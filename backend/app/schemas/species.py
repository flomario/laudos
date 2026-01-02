"""
LAUDSIS - Species and Breeds Schemas
Schemas Pydantic para espécies e raças
"""

from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime


# ========================================
# Species (Espécies)
# ========================================

class SpeciesBase(BaseModel):
    """Base para schemas de espécie."""
    name: str = Field(..., min_length=2, max_length=255)


class SpeciesCreate(SpeciesBase):
    """Schema para criação de espécie."""
    pass


class SpeciesUpdate(BaseModel):
    """Schema para atualização de espécie."""
    name: Optional[str] = Field(None, min_length=2, max_length=255)


class SpeciesResponse(BaseModel):
    """Schema de resposta com dados da espécie."""
    id: int
    name: str
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


class SpeciesWithBreeds(SpeciesResponse):
    """Schema de espécie com suas raças."""
    breeds: list["BreedResponse"] = []


# ========================================
# Breeds (Raças)
# ========================================

class BreedBase(BaseModel):
    """Base para schemas de raça."""
    name: str = Field(..., min_length=2, max_length=255)
    species_id: int


class BreedCreate(BreedBase):
    """Schema para criação de raça."""
    pass


class BreedUpdate(BaseModel):
    """Schema para atualização de raça."""
    name: Optional[str] = Field(None, min_length=2, max_length=255)
    species_id: Optional[int] = None


class BreedResponse(BaseModel):
    """Schema de resposta com dados da raça."""
    id: int
    name: str
    species_id: int
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


class BreedWithSpecies(BreedResponse):
    """Schema de raça com sua espécie."""
    species: SpeciesResponse


# Atualização para resolver referência circular
SpeciesWithBreeds.model_rebuild()
