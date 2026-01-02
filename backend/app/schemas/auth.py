"""
LAUDSIS - Authentication Schemas
Schemas Pydantic para autenticação
"""

from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime


class Token(BaseModel):
    """Resposta do endpoint de login."""
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class TokenPayload(BaseModel):
    """Payload decodificado do JWT."""
    sub: str  # user_id
    type: str  # access ou refresh
    exp: datetime


class LoginRequest(BaseModel):
    """Requisição de login."""
    username: str
    password: str


class RefreshTokenRequest(BaseModel):
    """Requisição de refresh do token."""
    refresh_token: str


class ChangePasswordRequest(BaseModel):
    """Requisição de troca de senha."""
    current_password: str
    new_password: str
    confirm_password: str


class ForgotPasswordRequest(BaseModel):
    """Requisição de recuperação de senha."""
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    """Requisição de reset de senha com token."""
    token: str
    new_password: str
    confirm_password: str


class UserResponse(BaseModel):
    """Resposta com dados do usuário."""
    id: int
    name: str
    username: str
    email: str
    user_type: str
    clinic_id: Optional[int] = None
    is_active: bool
    must_change_password: bool
    
    class Config:
        from_attributes = True


class LoginResponse(BaseModel):
    """Resposta completa do login."""
    user: UserResponse
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    must_change_password: bool = False
