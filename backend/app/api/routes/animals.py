"""
LAUDSIS - Animals Routes
Rotas CRUD de animais com auditoria
"""

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.db.database import get_db
from app.core.deps import get_current_user, get_current_super_or_admin
from app.models import Animal, AnimalLog, Species, Breed, Tutor, User, UserType
from app.schemas.animal import (
    AnimalCreate, AnimalUpdate, AnimalResponse, AnimalDetailResponse, AnimalListResponse,
    AnimalList, AnimalLogResponse
)

router = APIRouter(prefix="/animals", tags=["Animais"])


def log_animal_change(db: Session, animal_id: int, user: User, action: str, 
                      field_name: str = None, old_value: str = None, new_value: str = None):
    """Registra alteração no histórico do animal."""
    log = AnimalLog(
        animal_id=animal_id,
        user_id=user.id,
        user_name=user.name,
        action=action,
        field_name=field_name,
        old_value=old_value,
        new_value=new_value
    )
    db.add(log)


def animal_to_response(animal: Animal) -> AnimalResponse:
    """Converte animal para response incluindo tutor_name e clinic_name."""
    data = AnimalResponse.model_validate(animal)
    
    if animal.tutor:
        data.tutor_name = animal.tutor.name
        data.tutor_cpf = animal.tutor.cpf
        data.tutor_animals_count = len(animal.tutor.animals) if animal.tutor.animals else 0
        
        # Buscar última clínica vinculada (ordenado por shared_at DESC)
        if animal.tutor.shared_with_clinics:
            # shared_with_clinics é a relação via ClinicTutor, ordenar por mais recente
            last_link = sorted(animal.tutor.shared_with_clinics, 
                              key=lambda x: x.shared_at if x.shared_at else x.id, 
                              reverse=True)[0] if animal.tutor.shared_with_clinics else None
            if last_link and last_link.clinic:
                data.tutor_clinic_name = last_link.clinic.name
                data.tutor_last_clinic_id = last_link.clinic.id
        elif animal.tutor.clinic:
            # Fallback para clínica de origem se não houver compartilhamentos
            data.tutor_clinic_name = animal.tutor.clinic.name
            data.tutor_last_clinic_id = animal.tutor.clinic.id
    
    if animal.clinic:
        data.clinic_name = animal.clinic.name
    
    return data


@router.get("", response_model=AnimalList)
async def list_animals(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    species_id: Optional[int] = None,
    breed_id: Optional[int] = None,
    tutor_id: Optional[int] = None,
    is_active: Optional[bool] = True,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Lista animais da clínica do usuário.
    """
    query = db.query(Animal)
    
    # Filtro por clínica (exceto super)
    if current_user.user_type != UserType.SUPER:
        query = query.filter(Animal.clinic_id == current_user.clinic_id)
    
    # Filtro por busca (nome animal, microchip ou nome do tutor)
    if search:
        query = query.outerjoin(Tutor, Animal.tutor_id == Tutor.id).filter(
            or_(
                Animal.name.ilike(f"%{search}%"),
                Animal.microchip.ilike(f"%{search}%"),
                Tutor.name.ilike(f"%{search}%")
            )
        )
    
    # Filtro por espécie
    if species_id:
        query = query.filter(Animal.species_id == species_id)
    
    # Filtro por raça
    if breed_id:
        query = query.filter(Animal.breed_id == breed_id)
    
    # Filtro por tutor
    if tutor_id:
        query = query.filter(Animal.tutor_id == tutor_id)
    
    # Filtro por status
    if is_active is not None:
        query = query.filter(Animal.is_active == is_active)
    
    # Contagem total
    total = query.count()
    
    # Ordenação
    query = query.order_by(Animal.name)
    
    # Paginação
    items = query.offset((page - 1) * per_page).limit(per_page).all()
    
    return AnimalList(
        items=[animal_to_response(item) for item in items],
        total=total,
        page=page,
        per_page=per_page,
        pages=(total + per_page - 1) // per_page
    )


@router.get("/{animal_id}", response_model=AnimalDetailResponse)
async def get_animal(
    animal_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Obtém um animal por ID."""
    from sqlalchemy.orm import joinedload
    
    animal = db.query(Animal).options(
        joinedload(Animal.species),
        joinedload(Animal.breed),
        joinedload(Animal.tutor).joinedload(Tutor.clinics)
    ).filter(Animal.id == animal_id).first()
    
    if not animal:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Animal não encontrado"
        )
    
    # Verificar acesso
    if current_user.user_type != UserType.SUPER:
        if animal.clinic_id != current_user.clinic_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Acesso negado"
            )
    
    return AnimalDetailResponse.model_validate(animal)


@router.get("/{animal_id}/logs", response_model=list[AnimalLogResponse])
async def get_animal_logs(
    animal_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Obtém histórico de alterações de um animal."""
    animal = db.query(Animal).filter(Animal.id == animal_id).first()
    
    if not animal:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Animal não encontrado"
        )
    
    # Verificar acesso
    if current_user.user_type != UserType.SUPER:
        if animal.clinic_id != current_user.clinic_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Acesso negado"
            )
    
    logs = db.query(AnimalLog).filter(
        AnimalLog.animal_id == animal_id
    ).order_by(AnimalLog.created_at.desc()).all()
    
    return [AnimalLogResponse.model_validate(log) for log in logs]


@router.post("", response_model=AnimalResponse, status_code=status.HTTP_201_CREATED)
async def create_animal(
    data: AnimalCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Cria um novo animal."""
    # Verificar se espécie existe
    species = db.query(Species).filter(Species.id == data.species_id).first()
    if not species:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Espécie não encontrada"
        )
    
    # Verificar raça (se fornecida)
    if data.breed_id:
        breed = db.query(Breed).filter(
            Breed.id == data.breed_id,
            Breed.species_id == data.species_id
        ).first()
        if not breed:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Raça não encontrada ou não pertence à espécie selecionada"
            )
    
    # Verificar tutor (se fornecido)
    if data.tutor_id:
        tutor = db.query(Tutor).filter(Tutor.id == data.tutor_id).first()
        if not tutor:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Tutor não encontrado"
            )
    
    animal = Animal(
        **data.model_dump(),
        clinic_id=current_user.clinic_id,
        created_by=current_user.id
    )
    
    db.add(animal)
    db.flush()
    
    # Registrar criação no log
    log_animal_change(db, animal.id, current_user, "created")
    
    db.commit()
    db.refresh(animal)
    
    return AnimalResponse.model_validate(animal)


@router.put("/{animal_id}", response_model=AnimalResponse)
async def update_animal(
    animal_id: int,
    data: AnimalUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Atualiza um animal."""
    animal = db.query(Animal).filter(Animal.id == animal_id).first()
    
    if not animal:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Animal não encontrado"
        )
    
    # Verificar acesso
    if current_user.user_type != UserType.SUPER:
        if animal.clinic_id != current_user.clinic_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Acesso negado"
            )
    
    # Atualizar campos e registrar mudanças
    update_data = data.model_dump(exclude_unset=True)
    
    for field, new_value in update_data.items():
        old_value = getattr(animal, field)
        
        if old_value != new_value:
            # Registrar alteração no log
            log_animal_change(
                db, animal.id, current_user, "updated",
                field_name=field,
                old_value=str(old_value) if old_value is not None else None,
                new_value=str(new_value) if new_value is not None else None
            )
            setattr(animal, field, new_value)
    
    db.commit()
    db.refresh(animal)
    
    return AnimalResponse.model_validate(animal)


@router.delete("/{animal_id}")
async def delete_animal(
    animal_id: int,
    current_user: User = Depends(get_current_super_or_admin),
    db: Session = Depends(get_db)
):
    """Desativa um animal (soft delete)."""
    animal = db.query(Animal).filter(Animal.id == animal_id).first()
    
    if not animal:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Animal não encontrado"
        )
    
    # Verificar acesso
    if current_user.user_type != UserType.SUPER:
        if animal.clinic_id != current_user.clinic_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Acesso negado"
            )
    
    animal.is_active = False
    
    # Registrar desativação no log
    log_animal_change(db, animal.id, current_user, "deactivated")
    
    db.commit()
    
    return {"message": "Animal desativado com sucesso"}
