"""
LAUDSIS - Clinics Routes
Rotas CRUD de clínicas (apenas super admin)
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


@router.get("", response_model=ClinicList)
async def list_clinics(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    is_active: Optional[bool] = None,
    current_user: User = Depends(get_current_super_user),
    db: Session = Depends(get_db)
):
    """
    Lista clínicas com paginação e filtros.
    
    Apenas super admins podem acessar.
    """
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
    
    # Paginação
    offset = (page - 1) * per_page
    clinics = query.order_by(Clinic.name).offset(offset).limit(per_page).all()
    
    return ClinicList(
        items=[ClinicResponse.model_validate(c) for c in clinics],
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
    
    - Super: pode ver qualquer clínica
    - Admin/User: só pode ver sua própria clínica
    """
    clinic = db.query(Clinic).filter(Clinic.id == clinic_id).first()
    
    if not clinic:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Clínica não encontrada"
        )
    
    # Verificar permissão
    if current_user.user_type != UserType.SUPER:
        if current_user.clinic_id != clinic_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Acesso negado"
            )
    
    return ClinicResponse.model_validate(clinic)


@router.post("", response_model=ClinicResponse, status_code=status.HTTP_201_CREATED)
async def create_clinic(
    data: ClinicCreate,
    current_user: User = Depends(get_current_super_user),
    db: Session = Depends(get_db)
):
    """
    Cria uma nova clínica.
    
    Apenas super admins podem criar clínicas.
    """
    clinic = Clinic(**data.model_dump())
    
    db.add(clinic)
    db.commit()
    db.refresh(clinic)
    
    return ClinicResponse.model_validate(clinic)


@router.put("/{clinic_id}", response_model=ClinicResponse)
async def update_clinic(
    clinic_id: int,
    data: ClinicUpdate,
    current_user: User = Depends(get_current_super_user),
    db: Session = Depends(get_db)
):
    """
    Atualiza uma clínica.
    
    Apenas super admins podem atualizar clínicas.
    """
    clinic = db.query(Clinic).filter(Clinic.id == clinic_id).first()
    
    if not clinic:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Clínica não encontrada"
        )
    
    # Atualizar campos
    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(clinic, field, value)
    
    db.commit()
    db.refresh(clinic)
    
    return ClinicResponse.model_validate(clinic)


@router.delete("/{clinic_id}")
async def delete_clinic(
    clinic_id: int,
    current_user: User = Depends(get_current_super_user),
    db: Session = Depends(get_db)
):
    """
    Desativa uma clínica (soft delete).
    
    Apenas super admins podem desativar clínicas.
    """
    clinic = db.query(Clinic).filter(Clinic.id == clinic_id).first()
    
    if not clinic:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Clínica não encontrada"
        )
    
    clinic.is_active = False
    db.commit()
    
    return {"message": "Clínica desativada com sucesso"}
