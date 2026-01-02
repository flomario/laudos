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
    key: str
    value: str
    description: str | None
    clinic_id: int | None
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


@router.get("", response_model=list[SettingResponse])
async def list_settings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Lista todas as configurações.
    
    Super: vê todas
    Admin/User: vê globais + da sua clínica
    """
    query = db.query(Setting)
    
    if current_user.user_type != UserType.SUPER:
        query = query.filter(
            (Setting.clinic_id == None) |
            (Setting.clinic_id == current_user.clinic_id)
        )
    
    settings = query.order_by(Setting.key).all()
    return [SettingResponse.model_validate(s) for s in settings]


@router.get("/{key}")
async def get_setting(
    key: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Obtém uma configuração pelo key."""
    # Primeiro busca específica da clínica
    if current_user.clinic_id:
        setting = db.query(Setting).filter(
            Setting.key == key,
            Setting.clinic_id == current_user.clinic_id
        ).first()
        if setting:
            return {"key": key, "value": setting.value}
    
    # Depois busca global
    setting = db.query(Setting).filter(
        Setting.key == key,
        Setting.clinic_id == None
    ).first()
    
    if not setting:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Configuração não encontrada"
        )
    
    return {"key": key, "value": setting.value}


@router.post("", response_model=SettingResponse, status_code=status.HTTP_201_CREATED)
async def create_setting(
    data: SettingCreate,
    current_user: User = Depends(get_current_super_user),
    db: Session = Depends(get_db)
):
    """Cria uma nova configuração global. Apenas Super."""
    existing = db.query(Setting).filter(
        Setting.key == data.key,
        Setting.clinic_id == None
    ).first()
    
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Já existe uma configuração com este key"
        )
    
    setting = Setting(
        key=data.key,
        value=data.value,
        description=data.description,
        clinic_id=None
    )
    
    db.add(setting)
    db.commit()
    db.refresh(setting)
    
    return SettingResponse.model_validate(setting)


@router.put("/{key}", response_model=SettingResponse)
async def update_setting(
    key: str,
    data: SettingUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Atualiza uma configuração.
    
    Super: pode atualizar qualquer configuração global
    Admin: pode criar override para a sua clínica
    """
    if current_user.user_type == UserType.SUPER:
        setting = db.query(Setting).filter(
            Setting.key == key,
            Setting.clinic_id == None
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
    else:
        # Admin: criar ou atualizar override da clínica
        setting = db.query(Setting).filter(
            Setting.key == key,
            Setting.clinic_id == current_user.clinic_id
        ).first()
        
        if setting:
            setting.value = data.value
        else:
            # Verificar se existe a global
            global_setting = db.query(Setting).filter(
                Setting.key == key,
                Setting.clinic_id == None
            ).first()
            
            if not global_setting:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Configuração base não encontrada"
                )
            
            setting = Setting(
                key=key,
                value=data.value,
                description=f"Override para clínica {current_user.clinic_id}",
                clinic_id=current_user.clinic_id
            )
            db.add(setting)
        
        db.commit()
        db.refresh(setting)
        return SettingResponse.model_validate(setting)


@router.delete("/{key}")
async def delete_setting(
    key: str,
    current_user: User = Depends(get_current_super_user),
    db: Session = Depends(get_db)
):
    """Remove uma configuração global. Apenas Super."""
    setting = db.query(Setting).filter(
        Setting.key == key,
        Setting.clinic_id == None
    ).first()
    
    if not setting:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Configuração não encontrada"
        )
    
    db.delete(setting)
    db.commit()
    
    return {"message": "Configuração removida com sucesso"}
