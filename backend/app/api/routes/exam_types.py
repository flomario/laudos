"""
LAUDSIS - Exam Types Routes
Rotas CRUD de tipos de exame
"""

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from pydantic import BaseModel
from datetime import datetime

from app.db.database import get_db
from app.core.deps import get_current_user, get_current_super_or_admin
from app.models import ExamType, User, UserType

router = APIRouter(prefix="/exam-types", tags=["Tipos de Exame"])


class ExamTypeCreate(BaseModel):
    name: str
    description: Optional[str] = None
    is_active: bool = True


class ExamTypeUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None
    template_content: Optional[str] = None
    template_active: Optional[bool] = None


class ExamTypeResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    is_active: bool
    template_content: Optional[str] = None
    template_active: Optional[bool] = False
    clinic_id: Optional[int] = None
    created_at: datetime
    updated_at: datetime
    
    # Validator to handle NULL from database
    @property
    def template_active_safe(self) -> bool:
        return self.template_active if self.template_active is not None else False
    
    class Config:
        from_attributes = True


@router.get("", response_model=list[ExamTypeResponse])
async def list_exam_types(
    include_globals: bool = True,
    include_inactive: bool = False,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Lista tipos de exame.
    
    Retorna tipos globais (clinic_id=null) + tipos da clínica do usuário.
    """
    query = db.query(ExamType)
    
    # Filtrar por ativos (exceto se include_inactive=true)
    if not include_inactive:
        query = query.filter(ExamType.is_active == True)
    
    if current_user.user_type != UserType.SUPER:
        if include_globals:
            query = query.filter(
                (ExamType.clinic_id == None) | 
                (ExamType.clinic_id == current_user.clinic_id)
            )
        else:
            query = query.filter(ExamType.clinic_id == current_user.clinic_id)
    
    exam_types = query.order_by(ExamType.name).all()
    return [ExamTypeResponse.model_validate(et) for et in exam_types]


@router.get("/{exam_type_id}", response_model=ExamTypeResponse)
async def get_exam_type(
    exam_type_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Obtém um tipo de exame por ID."""
    exam_type = db.query(ExamType).filter(ExamType.id == exam_type_id).first()
    
    if not exam_type:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tipo de exame não encontrado"
        )
    
    return ExamTypeResponse.model_validate(exam_type)


@router.post("", response_model=ExamTypeResponse, status_code=status.HTTP_201_CREATED)
async def create_exam_type(
    data: ExamTypeCreate,
    current_user: User = Depends(get_current_super_or_admin),
    db: Session = Depends(get_db)
):
    """
    Cria um novo tipo de exame.
    
    Super: pode criar tipos globais (clinic_id=null)
    Admin: cria tipos específicos da sua clínica
    """
    clinic_id = None if current_user.user_type == UserType.SUPER else current_user.clinic_id
    
    exam_type = ExamType(
        **data.model_dump(),
        clinic_id=clinic_id
    )
    
    db.add(exam_type)
    db.commit()
    db.refresh(exam_type)
    
    return ExamTypeResponse.model_validate(exam_type)


@router.put("/{exam_type_id}", response_model=ExamTypeResponse)
async def update_exam_type(
    exam_type_id: int,
    data: ExamTypeUpdate,
    current_user: User = Depends(get_current_super_or_admin),
    db: Session = Depends(get_db)
):
    """Atualiza um tipo de exame."""
    exam_type = db.query(ExamType).filter(ExamType.id == exam_type_id).first()
    
    if not exam_type:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tipo de exame não encontrado"
        )
    
    # Verificar permissão
    if current_user.user_type != UserType.SUPER:
        if exam_type.clinic_id != current_user.clinic_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Você só pode editar tipos de exame da sua clínica"
            )
    
    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(exam_type, field, value)
    
    db.commit()
    db.refresh(exam_type)
    
    return ExamTypeResponse.model_validate(exam_type)


@router.delete("/{exam_type_id}")
async def delete_exam_type(
    exam_type_id: int,
    current_user: User = Depends(get_current_super_or_admin),
    db: Session = Depends(get_db)
):
    """Exclui um tipo de exame permanentemente."""
    exam_type = db.query(ExamType).filter(ExamType.id == exam_type_id).first()
    
    if not exam_type:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tipo de exame não encontrado"
        )
    
    # Verificar permissão
    if current_user.user_type != UserType.SUPER:
        if exam_type.clinic_id != current_user.clinic_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Acesso negado"
            )
    
    db.delete(exam_type)
    db.commit()
    
    return {"message": "Tipo de exame excluído com sucesso"}
