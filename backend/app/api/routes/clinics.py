"""
LAUDSIS - Clinics Routes
Rotas CRUD de clínicas (admin e super)
"""

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.db.database import get_db
from app.core.deps import get_current_super_user, get_current_user
from app.models import Clinic, User, UserType
from app.schemas.clinic import ClinicCreate, ClinicUpdate, ClinicResponse, ClinicList

router = APIRouter(prefix="/clinics", tags=["Clínicas"])


def require_admin_or_super(user: User):
    """Verifica se usuário é admin ou super."""
    if user.user_type not in (UserType.ADMIN, UserType.SUPER):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acesso negado. Apenas administradores podem acessar."
        )


@router.get("/check-unique")
async def check_clinic_unique(
    field: str = Query(..., description="Campo a verificar: cnpj, phone, email"),
    value: str = Query(..., description="Valor a verificar"),
    exclude_id: Optional[int] = Query(None, description="ID da clínica a excluir da verificação (para edição)"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Verifica se um valor já está em uso por outra clínica.
    Retorna { "exists": true/false }
    """
    require_admin_or_super(current_user)
    
    if not value or not value.strip():
        return {"exists": False}
    
    value = value.strip()
    
    # Mapear campo para coluna
    field_map = {
        "cnpj": Clinic.cnpj,
        "phone": Clinic.phone,
        "email": Clinic.email
    }
    
    if field not in field_map:
        raise HTTPException(status_code=400, detail=f"Campo inválido: {field}")
    
    column = field_map[field]
    query = db.query(Clinic).filter(column == value)
    
    # Excluir clínica atual da verificação (para edição)
    if exclude_id:
        query = query.filter(Clinic.id != exclude_id)
    
    exists = query.first() is not None
    return {"exists": exists}


@router.get("/options")
async def list_clinic_options(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Lista clínicas para combo box.
    
    Para admin/super: retorna todas as clínicas ativas.
    Para colaborador: retorna apenas a clínica do usuário.
    """
    if current_user.user_type in (UserType.ADMIN, UserType.SUPER):
        clinics = db.query(Clinic).filter(Clinic.is_active == True).order_by(Clinic.name).all()
    else:
        # Colaborador só vê sua própria clínica
        clinics = db.query(Clinic).filter(Clinic.id == current_user.clinic_id).all()
    
    return [{"id": c.id, "name": c.name} for c in clinics]


@router.get("", response_model=ClinicList)
async def list_clinics(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    is_active: Optional[bool] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Lista clínicas com paginação e filtros.
    
    Admin e Super podem acessar.
    """
    require_admin_or_super(current_user)
    
    query = db.query(Clinic)
    
    # Filtro por busca
    if search:
        query = query.filter(
            or_(
                Clinic.name.ilike(f"%{search}%"),
                Clinic.cnpj.ilike(f"%{search}%"),
                Clinic.city.ilike(f"%{search}%")
            )
        )
    
    # Filtro por status
    if is_active is not None:
        query = query.filter(Clinic.is_active == is_active)
    
    # Contagem total
    total = query.count()
    
    # Paginação - ordenar por clínica principal primeiro, depois alfabeticamente
    offset = (page - 1) * per_page
    clinics = query.order_by(Clinic.is_main.desc(), Clinic.name).offset(offset).limit(per_page).all()
    
    return ClinicList(
        items=[
            ClinicResponse(
                **{k: v for k, v in c.__dict__.items() if not k.startswith('_')},
                user_count=len(c.users) if c.users else 0
            ) for c in clinics
        ],
        total=total,
        page=page,
        per_page=per_page,
        pages=(total + per_page - 1) // per_page
    )


@router.get("/{clinic_id}", response_model=ClinicResponse)
async def get_clinic(
    clinic_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Obtém uma clínica por ID.
    
    - Super/Admin: pode ver qualquer clínica
    - User: só pode ver sua própria clínica
    """
    clinic = db.query(Clinic).filter(Clinic.id == clinic_id).first()
    
    if not clinic:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Clínica não encontrada"
        )
    
    # Verificar permissão
    if current_user.user_type == UserType.USER:
        if current_user.clinic_id != clinic_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Acesso negado"
            )
    
    return ClinicResponse.model_validate(clinic)


@router.post("", response_model=ClinicResponse, status_code=status.HTTP_201_CREATED)
async def create_clinic(
    data: ClinicCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Cria uma nova clínica.
    
    Admin e Super podem criar clínicas.
    """
    require_admin_or_super(current_user)
    
    # Se marcando como principal, desmarcar outras
    if data.is_main:
        db.query(Clinic).filter(Clinic.is_main == True).update({"is_main": False})
    
    clinic = Clinic(**data.model_dump())
    
    db.add(clinic)
    db.commit()
    db.refresh(clinic)
    
    return ClinicResponse.model_validate(clinic)


@router.put("/{clinic_id}", response_model=ClinicResponse)
async def update_clinic(
    clinic_id: int,
    data: ClinicUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Atualiza uma clínica.
    
    Admin e Super podem atualizar clínicas.
    """
    require_admin_or_super(current_user)
    
    clinic = db.query(Clinic).filter(Clinic.id == clinic_id).first()
    
    if not clinic:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Clínica não encontrada"
        )
    
    # Se marcando como principal, desmarcar outras
    if data.is_main is True:
        db.query(Clinic).filter(Clinic.is_main == True, Clinic.id != clinic_id).update({"is_main": False})
    
    # Atualizar campos
    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(clinic, field, value)
    
    db.commit()
    db.refresh(clinic)
    
    return ClinicResponse.model_validate(clinic)


@router.post("/{clinic_id}/toggle", response_model=ClinicResponse)
async def toggle_clinic_status(
    clinic_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Ativa/desativa uma clínica.
    
    Admin e Super podem ativar/desativar clínicas.
    """
    require_admin_or_super(current_user)
    
    clinic = db.query(Clinic).filter(Clinic.id == clinic_id).first()
    
    if not clinic:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Clínica não encontrada"
        )
    
    clinic.is_active = not clinic.is_active
    db.commit()
    db.refresh(clinic)
    
    status_text = "ativada" if clinic.is_active else "desativada"
    return ClinicResponse.model_validate(clinic)


@router.delete("/{clinic_id}")
async def delete_clinic(
    clinic_id: int,
    current_user: User = Depends(get_current_super_user),
    db: Session = Depends(get_db)
):
    """
    Exclui uma clínica permanentemente.
    
    Apenas Super pode excluir clínicas.
    """
    clinic = db.query(Clinic).filter(Clinic.id == clinic_id).first()
    
    if not clinic:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Clínica não encontrada"
        )
    
    # Verificar se há usuários vinculados
    users_count = db.query(User).filter(User.clinic_id == clinic_id).count()
    if users_count > 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Não é possível excluir. Existem {users_count} usuário(s) vinculado(s) a esta clínica."
        )
    
    db.delete(clinic)
    db.commit()
    
    return {"message": "Clínica excluída com sucesso"}
