"""
LAUDSIS - Settings Routes
Rotas CRUD de configurações do sistema
"""

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pydantic import BaseModel
from datetime import datetime

from app.db.database import get_db
from app.core.deps import get_current_user, get_current_super_user
from app.models import Setting, User, UserType

router = APIRouter(prefix="/settings", tags=["Configurações"])


class SettingResponse(BaseModel):
    id: int
    group: str
    key: str
    value: str | None
    type: str
    label: str | None
    description: str | None
    is_secret: bool
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


class SettingCreate(BaseModel):
    key: str
    value: str
    description: str | None = None


class SettingUpdate(BaseModel):
    value: str
    description: str | None = None


# ============================================
# Google Drive Settings (MUST come BEFORE generic routes)
# ============================================

class GoogleDriveSettingsUpdate(BaseModel):
    """Schema para atualizar todas as credenciais do Google Drive."""
    client_id: str
    client_secret: str
    refresh_token: str
    folder_id: str


class GoogleDriveSettingsResponse(BaseModel):
    client_id: str | None
    client_secret: str | None
    refresh_token: str | None
    folder_id: str | None
    is_configured: bool


def _get_or_create_google_setting(db: Session, key: str, value: str, label: str, description: str):
    """Helper para criar/atualizar configuração do Google Drive."""
    setting = db.query(Setting).filter(
        Setting.group == "google_drive",
        Setting.key == key
    ).first()
    
    if setting:
        setting.value = value
    else:
        setting = Setting(
            group="google_drive",
            key=key,
            value=value,
            type="string",
            label=label,
            description=description,
            is_secret=False
        )
        db.add(setting)
    
    return setting


@router.get("/google-drive/credentials", response_model=GoogleDriveSettingsResponse)
async def get_google_drive_credentials(
    current_user: User = Depends(get_current_super_user),
    db: Session = Depends(get_db)
):
    """
    Obtém as credenciais do Google Drive.
    
    Apenas Super Admin pode acessar.
    Valores exibidos por inteiro (sem máscara).
    """
    settings = db.query(Setting).filter(
        Setting.group == "google_drive"
    ).all()
    
    config = {s.key: s.value for s in settings}
    
    return GoogleDriveSettingsResponse(
        client_id=config.get("client_id"),
        client_secret=config.get("client_secret"),
        refresh_token=config.get("refresh_token"),
        folder_id=config.get("folder_id"),
        is_configured=all([
            config.get("client_id"),
            config.get("client_secret"),
            config.get("refresh_token"),
            config.get("folder_id")
        ])
    )


@router.put("/google-drive/credentials", response_model=GoogleDriveSettingsResponse)
async def update_google_drive_credentials(
    data: GoogleDriveSettingsUpdate,
    current_user: User = Depends(get_current_super_user),
    db: Session = Depends(get_db)
):
    """
    Atualiza as credenciais do Google Drive.
    
    As mudanças entram em vigor IMEDIATAMENTE (sem reiniciar o servidor).
    Apenas Super Admin pode modificar.
    """
    _get_or_create_google_setting(
        db, "client_id", data.client_id, 
        "Client ID", "ID do cliente OAuth do Google Cloud Console"
    )
    _get_or_create_google_setting(
        db, "client_secret", data.client_secret,
        "Client Secret", "Segredo do cliente OAuth"
    )
    _get_or_create_google_setting(
        db, "refresh_token", data.refresh_token,
        "Refresh Token", "Token de refresh para autenticação OAuth2"
    )
    _get_or_create_google_setting(
        db, "folder_id", data.folder_id,
        "Folder ID", "ID da pasta raiz no Google Drive"
    )
    
    db.commit()
    
    return GoogleDriveSettingsResponse(
        client_id=data.client_id,
        client_secret=data.client_secret,
        refresh_token=data.refresh_token,
        folder_id=data.folder_id,
        is_configured=True
    )


@router.get("/google-drive/test")
async def test_google_drive_connection(
    current_user: User = Depends(get_current_super_user),
    db: Session = Depends(get_db)
):
    """
    Testa a conexão com o Google Drive.
    
    Verifica se as credenciais estão corretas.
    """
    from app.services.google_drive import google_drive_service
    
    if not google_drive_service.is_configured():
        return {
            "status": "error",
            "message": "Google Drive não configurado. Preencha todas as credenciais."
        }
    
    try:
        folder_id = google_drive_service._get_folder_id()
        files = google_drive_service.list_files(folder_id)
        
        return {
            "status": "success",
            "message": f"Conexão OK! {len(files)} itens na pasta raiz.",
            "folder_id": folder_id
        }
    except Exception as e:
        return {
            "status": "error",
            "message": f"Erro: {str(e)}"
        }


# ============================================
# Generic Settings Routes (AFTER specific routes)
# ============================================

@router.get("", response_model=list[SettingResponse])
async def list_settings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Lista todas as configurações.
    
    Super: vê todas
    Outros: apenas configurações do grupo 'system'
    """
    query = db.query(Setting)
    
    if current_user.user_type != UserType.SUPER:
        query = query.filter(Setting.group == "system")
    
    settings = query.order_by(Setting.group, Setting.key).all()
    return [SettingResponse.model_validate(s) for s in settings]


@router.get("/{group}/{key}")
async def get_setting(
    group: str,
    key: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Obtém uma configuração pelo group e key."""
    setting = db.query(Setting).filter(
        Setting.group == group,
        Setting.key == key
    ).first()
    
    if not setting:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Configuração não encontrada"
        )
    
    return {"group": group, "key": key, "value": setting.value}


@router.post("", response_model=SettingResponse, status_code=status.HTTP_201_CREATED)
async def create_setting(
    data: SettingCreate,
    current_user: User = Depends(get_current_super_user),
    db: Session = Depends(get_db)
):
    """Cria uma nova configuração. Apenas Super."""
    existing = db.query(Setting).filter(
        Setting.group == "system",
        Setting.key == data.key
    ).first()
    
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Já existe uma configuração com este key"
        )
    
    setting = Setting(
        group="system",
        key=data.key,
        value=data.value,
        type="string",
        description=data.description
    )
    
    db.add(setting)
    db.commit()
    db.refresh(setting)
    
    return SettingResponse.model_validate(setting)


@router.put("/{group}/{key}", response_model=SettingResponse)
async def update_setting(
    group: str,
    key: str,
    data: SettingUpdate,
    current_user: User = Depends(get_current_super_user),
    db: Session = Depends(get_db)
):
    """
    Atualiza uma configuração. Apenas Super.
    """
    setting = db.query(Setting).filter(
        Setting.group == group,
        Setting.key == key
    ).first()
    
    if not setting:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Configuração não encontrada"
        )
    
    setting.value = data.value
    if data.description:
        setting.description = data.description
    
    db.commit()
    db.refresh(setting)
    return SettingResponse.model_validate(setting)


@router.delete("/{group}/{key}")
async def delete_setting(
    group: str,
    key: str,
    current_user: User = Depends(get_current_super_user),
    db: Session = Depends(get_db)
):
    """Remove uma configuração. Apenas Super."""
    setting = db.query(Setting).filter(
        Setting.group == group,
        Setting.key == key
    ).first()
    
    if not setting:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Configuração não encontrada"
        )
    
    db.delete(setting)
    db.commit()
    
    return {"message": "Configuração removida com sucesso"}
