"""
LAUDSIS - Clinic Schemas
Schemas Pydantic para clínicas
"""

from pydantic import BaseModel, EmailStr, Field
from typing import Optional
from datetime import datetime


class ClinicBase(BaseModel):
    """Base para schemas de clínica."""
    name: str = Field(..., min_length=2, max_length=255)
    cnpj: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = Field(None, max_length=2)
    phone: Optional[str] = None
    email: Optional[EmailStr] = None
    is_active: bool = True
    is_main: bool = False


class ClinicCreate(ClinicBase):
    """Schema para criação de clínica."""
    pass


class ClinicUpdate(BaseModel):
    """Schema para atualização de clínica."""
    name: Optional[str] = Field(None, min_length=2, max_length=255)
    cnpj: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = Field(None, max_length=2)
    phone: Optional[str] = None
    email: Optional[EmailStr] = None
    is_active: Optional[bool] = None
    is_main: Optional[bool] = None


class ClinicResponse(BaseModel):
    """Schema de resposta com dados da clínica."""
    id: int
    name: str
    cnpj: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    is_active: bool
    is_main: bool
    user_count: int = 0  # Quantidade de usuários vinculados
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


class ClinicList(BaseModel):
    """Schema para listagem paginada de clínicas."""
    items: list[ClinicResponse]
    total: int
    page: int
    per_page: int
    pages: int
