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
    
    # Documento
    document_number: Optional[str] = None
    document_issuer: Optional[str] = None
    document_uf: Optional[str] = Field(None, max_length=2)
    
    # Contato
    phone: str = Field(..., min_length=8, max_length=15)
    phone2: Optional[str] = None
    email: Optional[EmailStr] = None
    
    # Endereço
    cep: Optional[str] = Field(None, max_length=9)
    address: Optional[str] = None
    neighborhood: Optional[str] = None
    number: Optional[str] = None
    complement: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = Field(None, max_length=2)
    
    # Status
    is_active: bool = True


class TutorCreate(TutorBase):
    """Schema para criação de tutor."""
    clinic_id: Optional[int] = None


class TutorUpdate(BaseModel):
    """Schema para atualização de tutor."""
    name: Optional[str] = Field(None, min_length=2, max_length=100)
    cpf: Optional[str] = None
    
    # Documento
    document_number: Optional[str] = None
    document_issuer: Optional[str] = None
    document_uf: Optional[str] = Field(None, max_length=2)
    
    # Contato
    phone: Optional[str] = Field(None, min_length=8, max_length=15)
    phone2: Optional[str] = None
    email: Optional[EmailStr] = None
    
    # Endereço
    cep: Optional[str] = Field(None, max_length=9)
    address: Optional[str] = None
    neighborhood: Optional[str] = None
    number: Optional[str] = None
    complement: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = Field(None, max_length=2)
    
    # Status
    is_active: Optional[bool] = None
    
    # Clínica
    clinic_id: Optional[int] = None


class TutorResponse(BaseModel):
    """Schema de resposta com dados do tutor."""
    id: int
    name: str
    cpf: Optional[str] = None
    
    # Documento
    document_number: Optional[str] = None
    document_issuer: Optional[str] = None
    document_uf: Optional[str] = None
    
    # Contato
    phone: str
    phone2: Optional[str] = None
    email: Optional[str] = None
    
    # Endereço
    cep: Optional[str] = None
    address: Optional[str] = None
    neighborhood: Optional[str] = None
    number: Optional[str] = None
    complement: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    
    # Status
    is_active: bool = True
    
    clinic_id: Optional[int] = None
    clinic_name: Optional[str] = None  # Nome da clínica para exibição
    clinic_count: int = 1  # Quantidade de clínicas vinculadas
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


# Observações
class TutorObservationCreate(BaseModel):
    """Schema para criar observação do tutor."""
    content: str = Field(..., min_length=1)


class TutorObservationResponse(BaseModel):
    """Schema de resposta de observação."""
    id: int
    content: str
    tutor_id: int
    created_by_id: Optional[int] = None
    created_at: datetime
    
    class Config:
        from_attributes = True


class ClinicLinkInfo(BaseModel):
    """Informações de vínculo com clínica."""
    clinic_id: int
    clinic_name: str
    is_original: bool  # True se é a clínica original do tutor


class TutorDetailsResponse(BaseModel):
    """Schema completo para ficha do tutor (modal read-only)."""
    # Dados básicos
    id: int
    name: str
    cpf: Optional[str] = None
    
    # Documento
    document_number: Optional[str] = None
    document_issuer: Optional[str] = None
    document_uf: Optional[str] = None
    
    # Contato
    phone: str
    phone2: Optional[str] = None
    email: Optional[str] = None
    
    # Endereço
    cep: Optional[str] = None
    address: Optional[str] = None
    neighborhood: Optional[str] = None
    number: Optional[str] = None
    complement: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    
    # Status
    is_active: bool
    
    # Clínicas vinculadas
    clinic_links: list[ClinicLinkInfo] = []
    
    # Observações
    observations: list[TutorObservationResponse] = []
    
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True
