"""
LAUDSIS - Animal Schemas
Schemas Pydantic para animais
"""

from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime, date


class AnimalBase(BaseModel):
    """Base para schemas de animal."""
    name: str = Field(..., min_length=1, max_length=100)
    species_id: int
    breed_id: Optional[int] = None
    tutor_id: Optional[int] = None
    gender: str = "U"  # M, F, U
    birth_date: Optional[date] = None
    weight: Optional[float] = None
    color: Optional[str] = None
    microchip: Optional[str] = None
    notes: Optional[str] = None


class AnimalCreate(AnimalBase):
    """Schema para criação de animal."""
    pass


class AnimalUpdate(BaseModel):
    """Schema para atualização de animal."""
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    species_id: Optional[int] = None
    breed_id: Optional[int] = None
    tutor_id: Optional[int] = None
    gender: Optional[str] = None
    birth_date: Optional[date] = None
    weight: Optional[float] = None
    color: Optional[str] = None
    microchip: Optional[str] = None
    notes: Optional[str] = None
    is_active: Optional[bool] = None
    deceased_at: Optional[datetime] = None


class AnimalResponse(BaseModel):
    """Schema de resposta com dados do animal."""
    id: int
    name: str
    species_id: int
    breed_id: Optional[int] = None
    tutor_id: Optional[int] = None
    gender: str
    birth_date: Optional[date] = None
    weight: Optional[float] = None
    color: Optional[str] = None
    microchip: Optional[str] = None
    notes: Optional[str] = None
    is_active: bool
    deceased_at: Optional[datetime] = None
    clinic_id: int
    created_by: Optional[int] = None
    created_at: datetime
    updated_at: datetime
    tutor_name: Optional[str] = None
    tutor_cpf: Optional[str] = None
    tutor_animals_count: Optional[int] = None
    tutor_clinic_name: Optional[str] = None
    tutor_last_clinic_id: Optional[int] = None
    clinic_name: Optional[str] = None
    
    class Config:
        from_attributes = True


# Simple nested schemas for list display
class TutorBasicNested(BaseModel):
    """Simplified tutor info for list display."""
    id: int
    name: str
    
    class Config:
        from_attributes = True


# Enhanced AnimalResponse with tutor for list
class AnimalListResponse(AnimalResponse):
    """Animal response with tutor info for list display."""
    tutor: Optional[TutorBasicNested] = None


# Nested object schemas
class SpeciesNested(BaseModel):
    id: int
    name: str
    
    class Config:
        from_attributes = True


class BreedNested(BaseModel):
    id: int
    name: str
    
    class Config:
        from_attributes = True


class ClinicNested(BaseModel):
    id: int
    name: str
    
    class Config:
        from_attributes = True


class TutorNested(BaseModel):
    id: int
    name: str
    cpf: Optional[str] = None
    clinics: Optional[list[ClinicNested]] = None
    
    class Config:
        from_attributes = True


class AnimalDetailResponse(AnimalResponse):
    """Schema de resposta com dados completos e relações."""
    species: Optional[SpeciesNested] = None
    breed: Optional[BreedNested] = None
    tutor: Optional[TutorNested] = None


class AnimalWithRelations(AnimalResponse):
    """Schema de resposta com relações."""
    species_name: Optional[str] = None
    breed_name: Optional[str] = None
    tutor_name: Optional[str] = None


class AnimalList(BaseModel):
    """Schema para listagem paginada de animais."""
    items: list[AnimalResponse]
    total: int
    page: int
    per_page: int
    pages: int


class AnimalLogResponse(BaseModel):
    """Schema para log de alteração."""
    id: int
    animal_id: int
    user_id: Optional[int] = None
    user_name: Optional[str] = None
    action: str
    field_name: Optional[str] = None
    old_value: Optional[str] = None
    new_value: Optional[str] = None
    created_at: datetime
    
    class Config:
        from_attributes = True
