"""
LAUDSIS - User Schemas
Schemas Pydantic para usuários
"""

from pydantic import BaseModel, EmailStr, Field
from typing import Optional
from datetime import datetime


class UserBase(BaseModel):
    """Base para schemas de usuário."""
    name: str = Field(..., min_length=2, max_length=255)
    username: str = Field(..., min_length=3, max_length=255)
    email: EmailStr
    full_name: Optional[str] = None
    phone: Optional[str] = None
    user_type: str = "user"
    person_type: str = "PF"
    cpf: Optional[str] = None
    cnpj: Optional[str] = None
    crmv: Optional[str] = None
    clinic_id: Optional[int] = None
    is_active: bool = True


class UserCreate(UserBase):
    """Schema para criação de usuário."""
    password: str = Field(..., min_length=6)


class UserUpdate(BaseModel):
    """Schema para atualização de usuário."""
    name: Optional[str] = Field(None, min_length=2, max_length=255)
    username: Optional[str] = Field(None, min_length=3, max_length=255)
    email: Optional[EmailStr] = None
    full_name: Optional[str] = None
    phone: Optional[str] = None
    user_type: Optional[str] = None
    person_type: Optional[str] = None
    cpf: Optional[str] = None
    cnpj: Optional[str] = None
    crmv: Optional[str] = None
    clinic_id: Optional[int] = None
    is_active: Optional[bool] = None
    password: Optional[str] = Field(None, min_length=6)


class UserResponse(BaseModel):
    """Schema de resposta com dados do usuário."""
    id: int
    name: str
    username: str
    email: str
    full_name: Optional[str] = None
    phone: Optional[str] = None
    user_type: str
    person_type: str
    cpf: Optional[str] = None
    cnpj: Optional[str] = None
    crmv: Optional[str] = None
    clinic_id: Optional[int] = None
    clinic_name: Optional[str] = None  # Nome da clínica vinculada
    is_active: bool
    must_change_password: bool
    last_login: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


class UserList(BaseModel):
    """Schema para listagem paginada de usuários."""
    items: list[UserResponse]
    total: int
    page: int
    per_page: int
    pages: int


class PasswordChange(BaseModel):
    """Schema para alteração de senha."""
    password: str = Field(..., min_length=6, max_length=20)

