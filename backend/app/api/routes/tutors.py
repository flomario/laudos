"""
LAUDSIS - Tutors Routes
Rotas CRUD de tutores
"""

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.db.database import get_db
from app.core.deps import get_current_user, get_current_super_or_admin
from app.models import Tutor, ClinicTutor, User, UserType
from app.schemas.tutor import TutorCreate, TutorUpdate, TutorResponse, TutorList, TutorSearch

router = APIRouter(prefix="/tutors", tags=["Tutores"])


@router.get("", response_model=TutorList)
async def list_tutors(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Lista tutores da clínica do usuário.
    
    Super admins veem todos os tutores.
    """
    query = db.query(Tutor)
    
    # Filtro por clínica (exceto super)
    if current_user.user_type != UserType.SUPER:
        # Tutores da clínica + compartilhados
        shared_ids = db.query(ClinicTutor.tutor_id).filter(
            ClinicTutor.clinic_id == current_user.clinic_id
        ).subquery()
        
        query = query.filter(
            or_(
                Tutor.clinic_id == current_user.clinic_id,
                Tutor.id.in_(shared_ids)
            )
        )
    
    # Filtro por busca
    if search:
        query = query.filter(
            or_(
                Tutor.name.ilike(f"%{search}%"),
                Tutor.cpf.ilike(f"%{search}%"),
                Tutor.phone.ilike(f"%{search}%")
            )
        )
    
    # Contagem total
    total = query.count()
    
    # Paginação
    offset = (page - 1) * per_page
    tutors = query.order_by(Tutor.name).offset(offset).limit(per_page).all()
    
    return TutorList(
        items=[TutorResponse.model_validate(t) for t in tutors],
        total=total,
        page=page,
        per_page=per_page,
        pages=(total + per_page - 1) // per_page
    )


@router.get("/search-cpf", response_model=TutorSearch)
async def search_tutor_by_cpf(
    cpf: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Busca tutor globalmente por CPF.
    
    Usado para verificar se um tutor já existe em outra clínica
    antes de cadastrar repetidamente.
    """
    tutor = db.query(Tutor).filter(Tutor.cpf == cpf).first()
    
    if not tutor:
        return TutorSearch(cpf=cpf, found=False)
    
    # Verificar se já está na clínica do usuário
    is_mine = tutor.clinic_id == current_user.clinic_id
    is_shared = db.query(ClinicTutor).filter(
        ClinicTutor.clinic_id == current_user.clinic_id,
        ClinicTutor.tutor_id == tutor.id
    ).first() is not None
    
    return TutorSearch(
        cpf=cpf,
        found=True,
        tutor=TutorResponse.model_validate(tutor),
        can_share=not is_mine and not is_shared
    )


@router.post("/share/{tutor_id}")
async def share_tutor(
    tutor_id: int,
    current_user: User = Depends(get_current_super_or_admin),
    db: Session = Depends(get_db)
):
    """
    Compartilha um tutor de outra clínica para a clínica atual.
    """
    tutor = db.query(Tutor).filter(Tutor.id == tutor_id).first()
    
    if not tutor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tutor não encontrado"
        )
    
    # Verificar se já está compartilhado
    existing = db.query(ClinicTutor).filter(
        ClinicTutor.clinic_id == current_user.clinic_id,
        ClinicTutor.tutor_id == tutor_id
    ).first()
    
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tutor já está compartilhado com sua clínica"
        )
    
    # Criar compartilhamento
    share = ClinicTutor(
        clinic_id=current_user.clinic_id,
        tutor_id=tutor_id,
        shared_by=current_user.id
    )
    db.add(share)
    db.commit()
    
    return {"message": "Tutor compartilhado com sucesso"}


@router.get("/{tutor_id}", response_model=TutorResponse)
async def get_tutor(
    tutor_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Obtém um tutor por ID."""
    tutor = db.query(Tutor).filter(Tutor.id == tutor_id).first()
    
    if not tutor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tutor não encontrado"
        )
    
    # Verificar acesso (exceto super)
    if current_user.user_type != UserType.SUPER:
        is_mine = tutor.clinic_id == current_user.clinic_id
        is_shared = db.query(ClinicTutor).filter(
            ClinicTutor.clinic_id == current_user.clinic_id,
            ClinicTutor.tutor_id == tutor.id
        ).first() is not None
        
        if not is_mine and not is_shared:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Acesso negado"
            )
    
    return TutorResponse.model_validate(tutor)


@router.post("", response_model=TutorResponse, status_code=status.HTTP_201_CREATED)
async def create_tutor(
    data: TutorCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Cria um novo tutor vinculado à clínica do usuário."""
    # Verificar CPF único (se fornecido)
    if data.cpf:
        existing = db.query(Tutor).filter(Tutor.cpf == data.cpf).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Já existe um tutor com este CPF. Use a busca para compartilhar."
            )
    
    tutor = Tutor(
        **data.model_dump(),
        clinic_id=current_user.clinic_id
    )
    
    db.add(tutor)
    db.commit()
    db.refresh(tutor)
    
    return TutorResponse.model_validate(tutor)


@router.put("/{tutor_id}", response_model=TutorResponse)
async def update_tutor(
    tutor_id: int,
    data: TutorUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Atualiza um tutor."""
    tutor = db.query(Tutor).filter(Tutor.id == tutor_id).first()
    
    if not tutor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tutor não encontrado"
        )
    
    # Verificar permissão (só pode editar se for da clínica original)
    if current_user.user_type != UserType.SUPER:
        if tutor.clinic_id != current_user.clinic_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Você só pode editar tutores cadastrados pela sua clínica"
            )
    
    # Verificar CPF único (se mudou)
    if data.cpf and data.cpf != tutor.cpf:
        existing = db.query(Tutor).filter(Tutor.cpf == data.cpf).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Já existe um tutor com este CPF"
            )
    
    # Atualizar campos
    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(tutor, field, value)
    
    db.commit()
    db.refresh(tutor)
    
    return TutorResponse.model_validate(tutor)


@router.delete("/{tutor_id}")
async def delete_tutor(
    tutor_id: int,
    current_user: User = Depends(get_current_super_or_admin),
    db: Session = Depends(get_db)
):
    """Remove um tutor (apenas se não tiver animais vinculados)."""
    tutor = db.query(Tutor).filter(Tutor.id == tutor_id).first()
    
    if not tutor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tutor não encontrado"
        )
    
    # Verificar permissão
    if current_user.user_type != UserType.SUPER:
        if tutor.clinic_id != current_user.clinic_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Acesso negado"
            )
    
    # TODO: Verificar se tem animais vinculados
    
    db.delete(tutor)
    db.commit()
    
    return {"message": "Tutor removido com sucesso"}
