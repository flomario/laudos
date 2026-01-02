"""
LAUDSIS - Tutor Schemas
Schemas Pydantic para tutores
"""

from pydantic import BaseModel, EmailStr, Field
from typing import Optional
from datetime import datetime


class TutorBase(BaseModel):
    """Base para schemas de tutor."""
    name: str = Field(..., min_length=2, max_length=100)
    cpf: Optional[str] = None
    phone: str = Field(..., min_length=8, max_length=15)
    phone2: Optional[str] = None
    email: Optional[EmailStr] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = Field(None, max_length=2)
    notes: Optional[str] = None


class TutorCreate(TutorBase):
    """Schema para criação de tutor."""
    pass


class TutorUpdate(BaseModel):
    """Schema para atualização de tutor."""
    name: Optional[str] = Field(None, min_length=2, max_length=100)
    cpf: Optional[str] = None
    phone: Optional[str] = Field(None, min_length=8, max_length=15)
    phone2: Optional[str] = None
    email: Optional[EmailStr] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = Field(None, max_length=2)
    notes: Optional[str] = None


class TutorResponse(BaseModel):
    """Schema de resposta com dados do tutor."""
    id: int
    name: str
    cpf: Optional[str] = None
    phone: str
    phone2: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    notes: Optional[str] = None
    clinic_id: Optional[int] = None
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


class TutorList(BaseModel):
    """Schema para listagem paginada de tutores."""
    items: list[TutorResponse]
    total: int
    page: int
    per_page: int
    pages: int


class TutorSearch(BaseModel):
    """Schema para busca global de tutor por CPF."""
    cpf: str
    found: bool
    tutor: Optional[TutorResponse] = None
    can_share: bool = False  # Se pode compartilhar de outra clínica
