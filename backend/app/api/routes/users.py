"""
LAUDSIS - Users Routes
Rotas CRUD de usuários
"""

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.db.database import get_db
from app.core.security import get_password_hash
from app.core.deps import get_current_user, get_current_super_or_admin
from app.models import User, UserType
from app.schemas.user import UserCreate, UserUpdate, UserResponse, UserList, PasswordChange

router = APIRouter(prefix="/users", tags=["Usuários"])


@router.get("/available-roles")
async def get_available_roles(
    current_user: User = Depends(get_current_super_or_admin),
    db: Session = Depends(get_db)
):
    """
    Retorna quais tipos de usuário podem ser criados.
    
    Regras:
    - Super Admin: nunca pode ser criado (já existe 1)
    - Admin: só pode existir 1 no sistema
    - Colaborador: sempre disponível
    """
    # Verificar se já existe admin
    existing_admin = db.query(User).filter(
        User.user_type == UserType.ADMIN,
        User.is_active == True
    ).first()
    
    has_admin = existing_admin is not None
    
    return {
        "can_create_admin": not has_admin and current_user.user_type == UserType.SUPER,
        "can_create_user": True,
        "has_admin": has_admin,
        "default_type": "user" if has_admin else "admin"
    }


@router.get("/check-unique")
async def check_user_unique(
    field: str = Query(..., description="Campo a verificar: username, email, phone, cpf, cnpj, crmv"),
    value: str = Query(..., description="Valor a verificar"),
    exclude_id: Optional[int] = Query(None, description="ID do usuário a excluir da verificação (para edição)"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Verifica se um valor já está em uso por outro usuário.
    Retorna { "exists": true/false }
    """
    if not value or not value.strip():
        return {"exists": False}
    
    value = value.strip()
    
    # Mapear campo para coluna
    field_map = {
        "username": User.username,
        "email": User.email,
        "phone": User.phone,
        "cpf": User.cpf,
        "cnpj": User.cnpj,
        "crmv": User.crmv
    }
    
    if field not in field_map:
        raise HTTPException(status_code=400, detail=f"Campo inválido: {field}")
    
    column = field_map[field]
    query = db.query(User).filter(column == value)
    
    # Excluir usuário atual da verificação (para edição)
    if exclude_id:
        query = query.filter(User.id != exclude_id)
    
    exists = query.first() is not None
    return {"exists": exists}


@router.get("", response_model=UserList)
async def list_users(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    is_active: Optional[bool] = None,
    user_type: Optional[str] = None,
    clinic_id: Optional[int] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Lista usuários com paginação e filtros.
    
    Permissões:
    - Super: vê todos os usuários
    - Admin: vê apenas usuários da sua clínica
    - Colaborador: vê apenas colaboradores da mesma clínica (não vê admin/super)
    """
    query = db.query(User)
    
    # Regras de visibilidade baseadas no tipo do usuário atual
    if current_user.user_type == UserType.USER:
        # Colaborador: só vê outros colaboradores da mesma clínica
        query = query.filter(
            User.user_type == UserType.USER,
            User.clinic_id == current_user.clinic_id
        )
    elif current_user.user_type == UserType.ADMIN:
        # Admin: vê todos da sua clínica, mas não vê super
        query = query.filter(
            User.user_type != UserType.SUPER,
            User.clinic_id == current_user.clinic_id
        )
    else:
        # Super: vê todos
        if clinic_id:
            query = query.filter(User.clinic_id == clinic_id)
    
    # Filtro por busca
    if search:
        query = query.filter(
            or_(
                User.name.ilike(f"%{search}%"),
                User.username.ilike(f"%{search}%"),
                User.email.ilike(f"%{search}%")
            )
        )
    
    # Filtro por status
    if is_active is not None:
        query = query.filter(User.is_active == is_active)
    
    # Filtro por tipo
    if user_type:
        query = query.filter(User.user_type == user_type)
    
    # Contagem total
    total = query.count()
    
    # Ordenação hierárquica: super > admin > user, depois alfabético por nome
    from sqlalchemy import case
    user_type_order = case(
        (User.user_type == UserType.SUPER, 1),
        (User.user_type == UserType.ADMIN, 2),
        else_=3
    )
    
    # Paginação
    offset = (page - 1) * per_page
    users = query.order_by(user_type_order, User.name).offset(offset).limit(per_page).all()
    
    return UserList(
        items=[
            UserResponse(
                **{k: v for k, v in u.__dict__.items() if not k.startswith('_')},
                clinic_name=u.clinic.name if u.clinic else None
            ) for u in users
        ],
        total=total,
        page=page,
        per_page=per_page,
        pages=(total + per_page - 1) // per_page
    )


@router.get("/{user_id}", response_model=UserResponse)
async def get_user(
    user_id: int,
    current_user: User = Depends(get_current_super_or_admin),
    db: Session = Depends(get_db)
):
    """Obtém um usuário por ID."""
    user = db.query(User).filter(User.id == user_id).first()
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuário não encontrado"
        )
    
    # Admin só pode ver usuários da sua clínica
    if current_user.user_type == UserType.ADMIN and user.clinic_id != current_user.clinic_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acesso negado"
        )
    
    return UserResponse.model_validate(user)


@router.post("", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def create_user(
    data: UserCreate,
    current_user: User = Depends(get_current_super_or_admin),
    db: Session = Depends(get_db)
):
    """
    Cria um novo usuário.
    
    - Super: pode criar qualquer tipo de usuário
    - Admin: só pode criar usuários tipo 'user' na sua clínica
    """
    # Verificar permissões
    if current_user.user_type == UserType.ADMIN:
        if data.user_type in ["super", "admin"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Você não pode criar usuários admin ou super"
            )
        # Forçar clínica do admin
        data.clinic_id = current_user.clinic_id
    
    # Regra: Só pode haver 1 Super Admin no sistema
    if data.user_type == "super":
        existing_super = db.query(User).filter(
            User.user_type == UserType.SUPER,
            User.is_active == True
        ).first()
        if existing_super:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Já existe um Super Administrador no sistema"
            )
    
    # Regra: Só pode haver 1 Admin no sistema
    if data.user_type == "admin":
        existing_admin = db.query(User).filter(
            User.user_type == UserType.ADMIN,
            User.is_active == True
        ).first()
        if existing_admin:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Já existe um Administrador no sistema"
            )
    
    # Verificar username único
    existing = db.query(User).filter(User.username == data.username).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username já está em uso"
        )
    
    # Verificar email único
    existing = db.query(User).filter(User.email == data.email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email já está em uso"
        )
    
    # Criar usuário
    user = User(
        name=data.name,
        username=data.username,
        email=data.email,
        password=get_password_hash(data.password),
        full_name=data.full_name,
        phone=data.phone,
        user_type=UserType(data.user_type),
        cpf=data.cpf,
        cnpj=data.cnpj,
        crmv=data.crmv,
        clinic_id=data.clinic_id,
        is_active=data.is_active,
        must_change_password=True  # Forçar troca no primeiro login
    )
    
    db.add(user)
    db.commit()
    db.refresh(user)
    
    return UserResponse.model_validate(user)


@router.put("/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: int,
    data: UserUpdate,
    current_user: User = Depends(get_current_super_or_admin),
    db: Session = Depends(get_db)
):
    """Atualiza um usuário."""
    user = db.query(User).filter(User.id == user_id).first()
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuário não encontrado"
        )
    
    # Verificar permissões
    if current_user.user_type == UserType.ADMIN:
        if user.clinic_id != current_user.clinic_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Acesso negado"
            )
        if data.user_type and data.user_type in ["super", "admin"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Você não pode promover usuários"
            )
    
    # Regras de auto-ação (quando usuário está editando a si mesmo)
    if user.id == current_user.id:
        # Super não pode se rebaixar
        if current_user.user_type == UserType.SUPER and data.user_type and data.user_type != "super":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Super Admin não pode rebaixar a si mesmo"
            )
        # Admin não pode se promover a Super
        if current_user.user_type == UserType.ADMIN and data.user_type == "super":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Admin não pode se promover a Super"
            )
        # Colaborador não pode se auto-promover
        if current_user.user_type == UserType.USER and data.user_type in ["super", "admin"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Usuário não pode se auto-promover"
            )
    
    # Verificar username único (se mudou)
    if data.username and data.username != user.username:
        existing = db.query(User).filter(User.username == data.username).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Username já está em uso"
            )
    
    # Verificar email único (se mudou)
    if data.email and data.email != user.email:
        existing = db.query(User).filter(User.email == data.email).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email já está em uso"
            )
    
    # Atualizar campos
    update_data = data.model_dump(exclude_unset=True)
    
    # Hash de senha se foi fornecida
    if "password" in update_data:
        update_data["password"] = get_password_hash(update_data["password"])
    
    # Converter user_type para enum
    if "user_type" in update_data:
        update_data["user_type"] = UserType(update_data["user_type"])
    
    for field, value in update_data.items():
        setattr(user, field, value)
    
    db.commit()
    db.refresh(user)
    
    return UserResponse.model_validate(user)


@router.delete("/{user_id}")
async def delete_user(
    user_id: int,
    current_user: User = Depends(get_current_super_or_admin),
    db: Session = Depends(get_db)
):
    """
    Desativa um usuário (soft delete).
    
    Não permite deletar a si mesmo ou super admins.
    """
    if user_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Você não pode desativar a si mesmo"
        )
    
    user = db.query(User).filter(User.id == user_id).first()
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuário não encontrado"
        )
    
    # Não permite desativar super admins (exceto se for super)
    if user.user_type == UserType.SUPER and current_user.user_type != UserType.SUPER:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Você não pode desativar super administradores"
        )
    
    # Admin só pode desativar usuários da sua clínica
    if current_user.user_type == UserType.ADMIN and user.clinic_id != current_user.clinic_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acesso negado"
        )
    
    user.is_active = False
    db.commit()
    
    return {"message": "Usuário desativado com sucesso"}


@router.put("/{user_id}/password")
async def change_user_password(
    user_id: int,
    data: PasswordChange,
    current_user: User = Depends(get_current_super_or_admin),
    db: Session = Depends(get_db)
):
    """
    Altera a senha de um usuário.
    
    Validações:
    - Senha deve ter 6-20 caracteres
    - Mesmas regras de permissão que edição de usuário
    """
    user = db.query(User).filter(User.id == user_id).first()
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuário não encontrado"
        )
    
    # Verificar permissões (mesmas regras que update)
    if current_user.user_type == UserType.ADMIN:
        if user.clinic_id != current_user.clinic_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Acesso negado"
            )
        # Admin não pode alterar senha de super ou outro admin
        if user.user_type in [UserType.SUPER, UserType.ADMIN] and user.id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Você não pode alterar a senha deste usuário"
            )
    
    # Colaborador só pode alterar própria senha
    if current_user.user_type == UserType.USER and user.id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Você só pode alterar sua própria senha"
        )
    
    # Atualizar senha
    if user.id != current_user.id:
        # Admin/super alterando senha de OUTRO usuário → salvar em temp_password
        # A senha principal permanece intacta
        user.temp_password = get_password_hash(data.password)
        # NÃO alterar must_change_password aqui - será alterado no login
    else:
        # Usuário alterando PRÓPRIA senha → atualizar senha principal
        user.password = get_password_hash(data.password)
        user.must_change_password = False
        user.temp_password = None  # Limpar temp se existir
    db.commit()
    
    return {"message": "Senha alterada com sucesso"}


@router.post("/{user_id}/send-password-email")
async def send_password_email(
    user_id: int,
    data: PasswordChange,  # Body com password
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Envia a senha gerada por email para o usuário.
    Apenas Super Admin ou Admin pode enviar.
    """
    from app.services.email import email_service
    
    password = data.password  # Pegar do body
    
    # Verificar se email está configurado
    if not email_service.is_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Serviço de email não configurado. Configure MAIL_USERNAME e MAIL_PASSWORD."
        )
    
    # Apenas Super ou Admin
    if current_user.user_type not in [UserType.SUPER, UserType.ADMIN]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acesso negado"
        )
    
    # Buscar usuário
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuário não encontrado"
        )
    
    # Admin só pode enviar para colaboradores da mesma clínica
    if current_user.user_type == UserType.ADMIN:
        if user.user_type in [UserType.SUPER, UserType.ADMIN] and user.id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Você não pode enviar email para este usuário"
            )
    
    # Verificar se usuário tem email
    if not user.email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Usuário não possui email cadastrado"
        )
    
    # Enviar email
    success = email_service.send_password_email(
        to_email=user.email,
        user_name=user.name,
        password=password
    )
    
    if not success:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Falha ao enviar email. Verifique as configurações de SMTP."
        )
    
    return {"message": f"Senha enviada com sucesso para {user.email}"}

