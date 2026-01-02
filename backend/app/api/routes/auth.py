"""
LAUDSIS - Authentication Routes
Rotas de autenticação: login, logout, refresh, me
"""

from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.core.security import (
    verify_password, 
    get_password_hash,
    create_access_token, 
    create_refresh_token,
    decode_token
)
from app.core.deps import get_current_user
from app.models import User
from app.schemas.auth import (
    LoginRequest,
    LoginResponse,
    RefreshTokenRequest,
    Token,
    ChangePasswordRequest,
    UserResponse
)

router = APIRouter(prefix="/auth", tags=["Autenticação"])


@router.post("/login", response_model=Token)
async def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db)
):
    """
    Autenticação do usuário (OAuth2 form).
    
    Retorna tokens JWT (access e refresh).
    Use este endpoint com o Swagger Authorize.
    
    Verifica primeiro a senha principal, depois a senha temporária.
    Se logar com senha temporária, força troca de senha.
    """
    # Buscar usuário por username ou email
    user = db.query(User).filter(
        (User.username == form_data.username) | 
        (User.email == form_data.username)
    ).first()
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Usuário ou senha incorretos",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    # Verificar senha principal primeiro
    used_temp_password = False
    if verify_password(form_data.password, user.password):
        # Senha principal correta
        pass
    elif user.temp_password and verify_password(form_data.password, user.temp_password):
        # Senha temporária correta - marcar para forçar troca
        used_temp_password = True
    else:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Usuário ou senha incorretos",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    # Verificar se está ativo
    if not user.is_active:
        # Buscar email do admin para contato
        admin = db.query(User).filter(
            User.user_type == "admin",
            User.is_active == True
        ).first()
        admin_email = admin.email if admin else "suporte@example.com"
        
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Sua conta está desativada. Entre em contato com o administrador: {admin_email}"
        )
    
    # Se usou senha temporária, forçar troca de senha
    # NÃO limpar temp_password aqui - precisa dela no change-password
    if used_temp_password:
        user.must_change_password = True
    
    # Gerar tokens
    access_token = create_access_token(data={"sub": str(user.id)})
    refresh_token = create_refresh_token(data={"sub": str(user.id)})
    
    # Atualizar último login
    user.last_login = datetime.utcnow()
    db.commit()
    
    return Token(
        access_token=access_token,
        refresh_token=refresh_token
    )


@router.post("/login/json", response_model=LoginResponse)
async def login_json(
    credentials: LoginRequest,
    db: Session = Depends(get_db)
):
    """
    Autenticação do usuário (JSON).
    
    Retorna tokens JWT e dados completos do usuário.
    Use este endpoint para chamadas de API.
    """
    # Buscar usuário por username ou email
    user = db.query(User).filter(
        (User.username == credentials.username) | 
        (User.email == credentials.username)
    ).first()
    
    # Verificar se existe e senha está correta
    if not user or not verify_password(credentials.password, user.password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Usuário ou senha incorretos",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    # Verificar se está ativo
    if not user.is_active:
        # Buscar email do admin para contato
        admin = db.query(User).filter(
            User.user_type == "admin",
            User.is_active == True
        ).first()
        admin_email = admin.email if admin else "suporte@example.com"
        
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Sua conta está desativada. Entre em contato com o administrador: {admin_email}"
        )
    
    # Gerar tokens
    access_token = create_access_token(data={"sub": str(user.id)})
    refresh_token = create_refresh_token(data={"sub": str(user.id)})
    
    # Atualizar último login
    user.last_login = datetime.utcnow()
    db.commit()
    
    return LoginResponse(
        user=UserResponse.model_validate(user),
        access_token=access_token,
        refresh_token=refresh_token,
        must_change_password=user.must_change_password
    )


@router.post("/refresh", response_model=Token)
async def refresh_token(
    request: RefreshTokenRequest,
    db: Session = Depends(get_db)
):
    """
    Atualiza o access token usando o refresh token.
    """
    # Decodificar refresh token
    payload = decode_token(request.refresh_token)
    
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token de refresh inválido ou expirado"
        )
    
    # Verificar tipo do token
    if payload.get("type") != "refresh":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token inválido"
        )
    
    # Buscar usuário
    user_id = payload.get("sub")
    user = db.query(User).filter(User.id == int(user_id)).first()
    
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Usuário não encontrado ou desativado"
        )
    
    # Gerar novos tokens
    new_access_token = create_access_token(data={"sub": str(user.id)})
    new_refresh_token = create_refresh_token(data={"sub": str(user.id)})
    
    return Token(
        access_token=new_access_token,
        refresh_token=new_refresh_token
    )


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_user)):
    """
    Retorna os dados do usuário autenticado.
    """
    return UserResponse.model_validate(current_user)


@router.post("/change-password")
async def change_password(
    request: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Troca a senha do usuário autenticado.
    Aceita a senha atual (principal OU temporária).
    """
    # Verificar senha atual (pode ser a principal ou a temporária)
    password_valid = verify_password(request.current_password, current_user.password)
    temp_valid = current_user.temp_password and verify_password(request.current_password, current_user.temp_password)
    
    if not password_valid and not temp_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Senha atual incorreta"
        )
    
    # Verificar se novas senhas coincidem
    if request.new_password != request.confirm_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="As senhas não coincidem"
        )
    
    # Verificar tamanho mínimo
    if len(request.new_password) < 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A senha deve ter no mínimo 6 caracteres"
        )
    
    # Atualizar senha principal e limpar temporária
    current_user.password = get_password_hash(request.new_password)
    current_user.temp_password = None  # Limpar senha temporária
    current_user.must_change_password = False
    db.commit()
    
    return {"message": "Senha alterada com sucesso"}


@router.post("/logout")
async def logout(current_user: User = Depends(get_current_user)):
    """
    Logout do usuário.
    
    Nota: Com JWT, o logout é feito no cliente removendo o token.
    Este endpoint existe para compatibilidade e logging.
    """
    # Em uma implementação mais robusta, poderíamos adicionar
    # o token a uma blacklist no Redis
    return {"message": "Logout realizado com sucesso"}


@router.post("/forgot-password")
async def forgot_password(
    email: str,
    db: Session = Depends(get_db)
):
    """
    Recuperação de senha por email.
    Gera uma senha temporária e envia por email.
    """
    import secrets
    import string
    from app.services.email import email_service
    
    # Buscar usuário pelo email
    user = db.query(User).filter(User.email == email).first()
    
    # Por segurança, sempre retornamos sucesso mesmo se email não existir
    # para não revelar quais emails estão cadastrados
    if not user:
        return {"message": "Se o email estiver cadastrado, você receberá uma senha temporária."}
    
    # Verificar se usuário está ativo
    if not user.is_active:
        return {"message": "Se o email estiver cadastrado, você receberá uma senha temporária."}
    
    # Verificar se email está configurado
    if not email_service.is_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Serviço de email não configurado."
        )
    
    # Gerar senha temporária segura (12 caracteres)
    alphabet = string.ascii_letters + string.digits
    temp_password = ''.join(secrets.choice(alphabet) for _ in range(12))
    
    # Salvar senha temporária (NÃO substitui a senha principal!)
    # O must_change_password será setado no login quando usar temp_password
    user.temp_password = get_password_hash(temp_password)
    db.commit()
    
    # Enviar email com senha temporária
    success = email_service.send_password_email(
        to_email=user.email,
        user_name=user.name,
        password=temp_password
    )
    
    if not success:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erro ao enviar email. Tente novamente."
        )
    
    return {"message": "Se o email estiver cadastrado, você receberá uma senha temporária."}

