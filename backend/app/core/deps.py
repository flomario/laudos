"""
LAUDSIS - Authentication Dependencies
Dependências para verificação de autenticação nas rotas
"""

from typing import Optional
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.core.security import decode_token
from app.models import User, UserType

# Esquema OAuth2 - define onde buscar o token (header Authorization)
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
) -> User:
    """
    Dependency que retorna o usuário atual baseado no token JWT.
    
    Uso:
        @app.get("/me")
        def get_me(current_user: User = Depends(get_current_user)):
            return current_user
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Credenciais inválidas",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    # Decodificar token
    payload = decode_token(token)
    if payload is None:
        raise credentials_exception
    
    # Verificar tipo do token
    token_type = payload.get("type")
    if token_type != "access":
        raise credentials_exception
    
    # Extrair ID do usuário
    user_id: str = payload.get("sub")
    if user_id is None:
        raise credentials_exception
    
    # Buscar usuário no banco
    user = db.query(User).filter(User.id == int(user_id)).first()
    if user is None:
        raise credentials_exception
    
    # Verificar se está ativo
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Usuário desativado"
        )
    
    return user


async def get_current_active_user(
    current_user: User = Depends(get_current_user)
) -> User:
    """
    Dependency que retorna o usuário atual se estiver ativo.
    Alias para get_current_user com verificação adicional.
    """
    if not current_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Usuário desativado"
        )
    return current_user


async def get_current_super_or_admin(
    current_user: User = Depends(get_current_user)
) -> User:
    """
    Dependency que verifica se o usuário é super ou admin.
    
    Uso para rotas que só admin/super podem acessar.
    """
    if current_user.user_type not in (UserType.SUPER, UserType.ADMIN):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acesso negado. Requer permissão de administrador."
        )
    return current_user


async def get_current_super_user(
    current_user: User = Depends(get_current_user)
) -> User:
    """
    Dependency que verifica se o usuário é super admin.
    
    Uso para rotas que só super admin pode acessar.
    """
    if current_user.user_type != UserType.SUPER:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acesso negado. Requer permissão de super administrador."
        )
    return current_user


def require_clinic_access(clinic_id: int):
    """
    Dependency factory que verifica se o usuário tem acesso a uma clínica.
    
    Uso:
        @app.get("/clinics/{clinic_id}/users")
        def get_clinic_users(
            clinic_id: int,
            current_user: User = Depends(require_clinic_access(clinic_id))
        ):
            ...
    """
    async def _check_access(
        current_user: User = Depends(get_current_user)
    ) -> User:
        # Super tem acesso a tudo
        if current_user.user_type == UserType.SUPER:
            return current_user
        
        # Verificar se pertence à clínica
        if current_user.clinic_id != clinic_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Acesso negado a esta clínica"
            )
        
        return current_user
    
    return _check_access
