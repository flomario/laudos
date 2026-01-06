"""
LAUDSIS - Settings Service
Serviço para gerenciar configurações do sistema armazenadas no banco de dados
"""

from typing import Optional, Dict, Any
from sqlalchemy.orm import Session

from app.models import Setting


class SettingsService:
    """
    Serviço para acessar e modificar configurações do sistema.
    
    Grupos disponíveis:
    - google_drive: Credenciais do Google Drive
    - storage: Configurações de armazenamento
    - system: Configurações gerais
    """
    
    def __init__(self, db: Session):
        self.db = db
    
    def get(self, group: str, key: str, default: Any = None) -> Any:
        """
        Obtém o valor de uma configuração.
        
        Args:
            group: Grupo da configuração (ex: 'google_drive')
            key: Chave da configuração (ex: 'client_id')
            default: Valor padrão se não encontrar
            
        Returns:
            Valor da configuração convertido para o tipo correto
        """
        setting = self.db.query(Setting).filter(
            Setting.group == group,
            Setting.key == key
        ).first()
        
        if setting is None:
            return default
        
        return setting.get_value()
    
    def set(self, group: str, key: str, value: Any, 
            label: str = None, description: str = None,
            value_type: str = "string", is_secret: bool = False) -> Setting:
        """
        Define ou atualiza uma configuração.
        
        Args:
            group: Grupo da configuração
            key: Chave da configuração
            value: Valor a armazenar
            label: Rótulo amigável para exibição
            description: Descrição da configuração
            value_type: Tipo do valor (string, boolean, integer, json)
            is_secret: Se é um valor sensível
            
        Returns:
            Objeto Setting salvo
        """
        setting = self.db.query(Setting).filter(
            Setting.group == group,
            Setting.key == key
        ).first()
        
        if setting is None:
            setting = Setting(
                group=group,
                key=key
            )
            self.db.add(setting)
        
        # Converter valor para string
        if value is None:
            str_value = None
        elif value_type == "boolean":
            str_value = "true" if value else "false"
        elif value_type == "json":
            import json
            str_value = json.dumps(value)
        else:
            str_value = str(value)
        
        setting.value = str_value
        setting.type = value_type
        
        if label is not None:
            setting.label = label
        if description is not None:
            setting.description = description
        
        setting.is_secret = is_secret
        
        self.db.commit()
        self.db.refresh(setting)
        
        return setting
    
    def get_group(self, group: str) -> Dict[str, Any]:
        """
        Obtém todas as configurações de um grupo.
        
        Returns:
            Dicionário com chave -> valor
        """
        settings = self.db.query(Setting).filter(
            Setting.group == group
        ).all()
        
        return {s.key: s.get_value() for s in settings}
    
    def get_group_full(self, group: str) -> list:
        """
        Obtém todas as configurações de um grupo com metadados completos.
        
        Returns:
            Lista de dicionários com todos os campos
        """
        settings = self.db.query(Setting).filter(
            Setting.group == group
        ).order_by(Setting.key).all()
        
        return [
            {
                "id": s.id,
                "key": s.key,
                "value": s.get_value(),
                "type": s.type,
                "label": s.label,
                "description": s.description,
                "is_secret": s.is_secret
            }
            for s in settings
        ]
    
    def delete(self, group: str, key: str) -> bool:
        """
        Remove uma configuração.
        
        Returns:
            True se removida, False se não existia
        """
        setting = self.db.query(Setting).filter(
            Setting.group == group,
            Setting.key == key
        ).first()
        
        if setting:
            self.db.delete(setting)
            self.db.commit()
            return True
        
        return False


# ============================================
# Funções utilitárias para Google Drive
# ============================================

def get_google_drive_settings(db: Session) -> Dict[str, str]:
    """
    Obtém as credenciais do Google Drive do banco de dados.
    
    Returns:
        Dict com client_id, client_secret, refresh_token, folder_id
    """
    service = SettingsService(db)
    return {
        "client_id": service.get("google_drive", "client_id"),
        "client_secret": service.get("google_drive", "client_secret"),
        "refresh_token": service.get("google_drive", "refresh_token"),
        "folder_id": service.get("google_drive", "folder_id"),
    }


def setup_google_drive_settings(
    db: Session,
    client_id: str,
    client_secret: str,
    refresh_token: str,
    folder_id: str
) -> None:
    """
    Configura as credenciais do Google Drive no banco de dados.
    """
    service = SettingsService(db)
    
    service.set(
        "google_drive", "client_id", client_id,
        label="Client ID",
        description="ID do cliente OAuth do Google Cloud Console",
        is_secret=False  # Não é secret, exibir por inteiro
    )
    
    service.set(
        "google_drive", "client_secret", client_secret,
        label="Client Secret",
        description="Segredo do cliente OAuth do Google Cloud Console",
        is_secret=False  # Exibir por inteiro conforme solicitação
    )
    
    service.set(
        "google_drive", "refresh_token", refresh_token,
        label="Refresh Token",
        description="Token de refresh para autenticação OAuth2",
        is_secret=False  # Exibir por inteiro conforme solicitação
    )
    
    service.set(
        "google_drive", "folder_id", folder_id,
        label="Folder ID",
        description="ID da pasta raiz no Google Drive para armazenar anexos",
        is_secret=False
    )
