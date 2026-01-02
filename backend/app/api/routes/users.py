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
from app.schemas.user import UserCreate, UserUpdate, UserResponse, UserList

router = APIRouter(prefix="/users", tags=["Usuários"])


@router.get("", response_model=UserList)
async def list_users(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    is_active: Optional[bool] = None,
    user_type: Optional[str] = None,
    clinic_id: Optional[int] = None,
    current_user: User = Depends(get_current_super_or_admin),
    db: Session = Depends(get_db)
):
    """
    Lista usuários com paginação e filtros.
    
    Apenas super admins e admins podem acessar.
    - Super: vê todos os usuários
    - Admin: vê apenas usuários da sua clínica
    """
    query = db.query(User)
    
    # Filtro por clínica (admin só vê sua clínica)
    if current_user.user_type == UserType.ADMIN:
        query = query.filter(User.clinic_id == current_user.clinic_id)
    elif clinic_id:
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
    
    # Paginação
    offset = (page - 1) * per_page
    users = query.order_by(User.name).offset(offset).limit(per_page).all()
    
    return UserList(
        items=[UserResponse.model_validate(u) for u in users],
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
