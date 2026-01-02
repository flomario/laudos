"""
LAUDSIS - Species and Breeds Routes
Rotas CRUD de espécies e raças
"""

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.core.deps import get_current_user, get_current_super_user
from app.models import Species, Breed, User
from app.schemas.species import (
    SpeciesCreate, SpeciesUpdate, SpeciesResponse, SpeciesWithBreeds,
    BreedCreate, BreedUpdate, BreedResponse, BreedWithSpecies
)

router = APIRouter(prefix="/species", tags=["Espécies e Raças"])


# ========================================
# Species (Espécies)
# ========================================

@router.get("", response_model=list[SpeciesResponse])
async def list_species(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Lista todas as espécies.
    
    Qualquer usuário autenticado pode acessar.
    """
    species = db.query(Species).order_by(Species.name).all()
    return [SpeciesResponse.model_validate(s) for s in species]


@router.get("/{species_id}", response_model=SpeciesWithBreeds)
async def get_species(
    species_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Obtém uma espécie com suas raças.
    """
    species = db.query(Species).filter(Species.id == species_id).first()
    
    if not species:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Espécie não encontrada"
        )
    
    return SpeciesWithBreeds.model_validate(species)


@router.post("", response_model=SpeciesResponse, status_code=status.HTTP_201_CREATED)
async def create_species(
    data: SpeciesCreate,
    current_user: User = Depends(get_current_super_user),
    db: Session = Depends(get_db)
):
    """
    Cria uma nova espécie.
    
    Apenas super admins podem criar espécies.
    """
    # Verificar nome único
    existing = db.query(Species).filter(Species.name == data.name).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Já existe uma espécie com este nome"
        )
    
    species = Species(name=data.name)
    db.add(species)
    db.commit()
    db.refresh(species)
    
    return SpeciesResponse.model_validate(species)


@router.put("/{species_id}", response_model=SpeciesResponse)
async def update_species(
    species_id: int,
    data: SpeciesUpdate,
    current_user: User = Depends(get_current_super_user),
    db: Session = Depends(get_db)
):
    """
    Atualiza uma espécie.
    """
    species = db.query(Species).filter(Species.id == species_id).first()
    
    if not species:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Espécie não encontrada"
        )
    
    if data.name:
        # Verificar nome único
        existing = db.query(Species).filter(
            Species.name == data.name,
            Species.id != species_id
        ).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Já existe uma espécie com este nome"
            )
        species.name = data.name
    
    db.commit()
    db.refresh(species)
    
    return SpeciesResponse.model_validate(species)


@router.delete("/{species_id}")
async def delete_species(
    species_id: int,
    current_user: User = Depends(get_current_super_user),
    db: Session = Depends(get_db)
):
    """
    Remove uma espécie e suas raças.
    
    CUIDADO: Isso é uma exclusão permanente!
    """
    species = db.query(Species).filter(Species.id == species_id).first()
    
    if not species:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Espécie não encontrada"
        )
    
    # Verificar se há animais usando esta espécie
    # (será implementado quando tivermos a tabela de animais conectada)
    
    db.delete(species)
    db.commit()
    
    return {"message": "Espécie removida com sucesso"}


# ========================================
# Breeds (Raças)
# ========================================

@router.get("/{species_id}/breeds", response_model=list[BreedResponse])
async def list_breeds(
    species_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Lista raças de uma espécie.
    """
    breeds = db.query(Breed).filter(
        Breed.species_id == species_id
    ).order_by(Breed.name).all()
    
    return [BreedResponse.model_validate(b) for b in breeds]


@router.post("/{species_id}/breeds", response_model=BreedResponse, status_code=status.HTTP_201_CREATED)
async def create_breed(
    species_id: int,
    data: BreedCreate,
    current_user: User = Depends(get_current_super_user),
    db: Session = Depends(get_db)
):
    """
    Cria uma nova raça.
    """
    # Verificar se espécie existe
    species = db.query(Species).filter(Species.id == species_id).first()
    if not species:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Espécie não encontrada"
        )
    
    # Verificar nome único na espécie
    existing = db.query(Breed).filter(
        Breed.name == data.name,
        Breed.species_id == species_id
    ).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Já existe uma raça com este nome nesta espécie"
        )
    
    breed = Breed(name=data.name, species_id=species_id)
    db.add(breed)
    db.commit()
    db.refresh(breed)
    
    return BreedResponse.model_validate(breed)


@router.put("/breeds/{breed_id}", response_model=BreedResponse)
async def update_breed(
    breed_id: int,
    data: BreedUpdate,
    current_user: User = Depends(get_current_super_user),
    db: Session = Depends(get_db)
):
    """
    Atualiza uma raça.
    """
    breed = db.query(Breed).filter(Breed.id == breed_id).first()
    
    if not breed:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Raça não encontrada"
        )
    
    if data.name:
        species_id = data.species_id or breed.species_id
        existing = db.query(Breed).filter(
            Breed.name == data.name,
            Breed.species_id == species_id,
            Breed.id != breed_id
        ).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Já existe uma raça com este nome nesta espécie"
            )
        breed.name = data.name
    
    if data.species_id:
        # Verificar se espécie existe
        species = db.query(Species).filter(Species.id == data.species_id).first()
        if not species:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Espécie não encontrada"
            )
        breed.species_id = data.species_id
    
    db.commit()
    db.refresh(breed)
    
    return BreedResponse.model_validate(breed)


@router.delete("/breeds/{breed_id}")
async def delete_breed(
    breed_id: int,
    current_user: User = Depends(get_current_super_user),
    db: Session = Depends(get_db)
):
    """
    Remove uma raça.
    """
    breed = db.query(Breed).filter(Breed.id == breed_id).first()
    
    if not breed:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Raça não encontrada"
        )
    
    db.delete(breed)
    db.commit()
    
    return {"message": "Raça removida com sucesso"}
