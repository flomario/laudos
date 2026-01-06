"""
LAUDSIS - Google Drive Service
Serviço de upload para Google Drive com OAuth2
Credenciais são lidas do banco de dados (tabela settings)
"""

import io
import time
from typing import Optional, Dict, List
from pathlib import Path

from google.oauth2.credentials import Credentials
from google.auth.transport.requests import Request
from googleapiclient.discovery import build
from googleapiclient.http import MediaFileUpload, MediaIoBaseUpload
from sqlalchemy.orm import Session

from app.db.database import SessionLocal
from app.models import Setting


# Cache global para evitar múltiplas queries ao banco
_config_cache: Dict[str, Optional[str]] = {}
_config_cache_time: float = 0
_CONFIG_CACHE_TTL = 60  # Cache por 60 segundos


def _get_google_drive_config_from_db() -> Dict[str, Optional[str]]:
    """Busca credenciais do Google Drive do banco de dados (com cache)."""
    global _config_cache, _config_cache_time
    
    # Verificar se cache ainda é válido
    if _config_cache and (time.time() - _config_cache_time) < _CONFIG_CACHE_TTL:
        return _config_cache
    
    # Buscar do banco
    db = SessionLocal()
    try:
        settings_dict = {}
        keys = ["client_id", "client_secret", "refresh_token", "folder_id"]
        
        for key in keys:
            setting = db.query(Setting).filter(
                Setting.group == "google_drive",
                Setting.key == key
            ).first()
            settings_dict[key] = setting.value if setting else None
        
        # Atualizar cache
        _config_cache = settings_dict
        _config_cache_time = time.time()
        
        return settings_dict
    finally:
        db.close()


class GoogleDriveService:
    """
    Serviço para upload de arquivos para o Google Drive.
    
    Credenciais são lidas do banco de dados (tabela settings) com cache de 60s.
    Isso permite alterações em tempo real sem reiniciar o servidor.
    
    Estrutura de pastas:
    📁 [folder_id] (pasta raiz configurada)
    └── 📁 [protocolo] (ex: 20260106-000001)
        ├── 📄 arquivos do laudo
        └── 📁 thumbnail/
            └── 📷 previews DICOM
    """
    
    def __init__(self):
        self._service = None
        self._credentials = None
        self._credentials_time: float = 0
        self._CREDENTIALS_TTL = 300  # Credentials válidas por 5 minutos
    
    def _get_config(self, force_refresh: bool = False) -> Dict[str, Optional[str]]:
        """Obtém configurações do banco de dados (com cache)."""
        if force_refresh:
            global _config_cache_time
            _config_cache_time = 0
        return _get_google_drive_config_from_db()
    
    def _get_credentials(self) -> Optional[Credentials]:
        """Obtém credenciais OAuth2 do Google usando dados do banco."""
        config = self._get_config()
        
        if not all([
            config.get("client_id"),
            config.get("client_secret"),
            config.get("refresh_token")
        ]):
            return None
        
        try:
            creds = Credentials(
                token=None,
                refresh_token=config["refresh_token"],
                token_uri="https://oauth2.googleapis.com/token",
                client_id=config["client_id"],
                client_secret=config["client_secret"],
            )
            
            # Refresh token se necessário
            if creds.expired or not creds.valid:
                creds.refresh(Request())
            
            return creds
        except Exception as e:
            print(f"Erro ao obter credenciais Google: {e}")
            return None
    
    def _get_service(self):
        """Retorna instância do serviço Google Drive API."""
        # Sempre recria o serviço para usar credenciais atualizadas
        creds = self._get_credentials()
        if creds:
            return build('drive', 'v3', credentials=creds)
        return None
    
    def _get_folder_id(self) -> Optional[str]:
        """Obtém o ID da pasta raiz do banco de dados."""
        config = self._get_config()
        return config.get("folder_id")
    
    def is_configured(self) -> bool:
        """Verifica se o Google Drive está configurado no banco."""
        config = self._get_config()
        return all([
            config.get("client_id"),
            config.get("client_secret"),
            config.get("refresh_token"),
            config.get("folder_id")
        ])
    
    def create_folder(self, name: str, parent_id: Optional[str] = None) -> Optional[str]:
        """
        Cria uma pasta no Google Drive.
        
        Args:
            name: Nome da pasta
            parent_id: ID da pasta pai (usa folder_id do banco como default)
            
        Returns:
            ID da pasta criada ou None se erro
        """
        service = self._get_service()
        if not service:
            return None
        
        parent = parent_id or self._get_folder_id()
        
        try:
            # Verificar se pasta já existe
            existing = self.find_folder(name, parent)
            if existing:
                return existing
            
            # Criar pasta
            file_metadata = {
                'name': name,
                'mimeType': 'application/vnd.google-apps.folder',
                'parents': [parent] if parent else []
            }
            
            folder = service.files().create(
                body=file_metadata,
                fields='id'
            ).execute()
            
            return folder.get('id')
            
        except Exception as e:
            print(f"Erro ao criar pasta no Google Drive: {e}")
            return None
    
    def find_folder(self, name: str, parent_id: Optional[str] = None) -> Optional[str]:
        """
        Busca uma pasta pelo nome.
        
        Returns:
            ID da pasta ou None se não encontrada
        """
        service = self._get_service()
        if not service:
            return None
        
        parent = parent_id or self._get_folder_id()
        
        try:
            query = f"name='{name}' and mimeType='application/vnd.google-apps.folder' and trashed=false"
            if parent:
                query += f" and '{parent}' in parents"
            
            results = service.files().list(
                q=query,
                spaces='drive',
                fields='files(id, name)'
            ).execute()
            
            files = results.get('files', [])
            return files[0]['id'] if files else None
            
        except Exception as e:
            print(f"Erro ao buscar pasta: {e}")
            return None
    
    def upload_file(
        self, 
        file_path: str, 
        folder_id: str, 
        filename: Optional[str] = None,
        mime_type: Optional[str] = None
    ) -> Optional[Dict]:
        """
        Faz upload de um arquivo para o Google Drive.
        
        Args:
            file_path: Caminho local do arquivo
            folder_id: ID da pasta de destino no Drive
            filename: Nome do arquivo no Drive (opcional, usa nome original)
            mime_type: Tipo MIME (opcional, detecta automaticamente)
            
        Returns:
            Dict com id, name, webViewLink ou None se erro
        """
        service = self._get_service()
        if not service:
            return None
        
        path = Path(file_path)
        if not path.exists():
            return None
        
        try:
            file_metadata = {
                'name': filename or path.name,
                'parents': [folder_id]
            }
            
            media = MediaFileUpload(
                str(path),
                mimetype=mime_type,
                resumable=True
            )
            
            file = service.files().create(
                body=file_metadata,
                media_body=media,
                fields='id, name, webViewLink, webContentLink'
            ).execute()
            
            return {
                'id': file.get('id'),
                'name': file.get('name'),
                'webViewLink': file.get('webViewLink'),
                'webContentLink': file.get('webContentLink'),
            }
            
        except Exception as e:
            print(f"Erro ao fazer upload para Google Drive: {e}")
            return None
    
    def upload_file_bytes(
        self, 
        file_bytes: bytes, 
        filename: str,
        folder_id: str,
        mime_type: str
    ) -> Optional[Dict]:
        """
        Faz upload de bytes para o Google Drive (útil para arquivos em memória).
        """
        service = self._get_service()
        if not service:
            return None
        
        try:
            file_metadata = {
                'name': filename,
                'parents': [folder_id]
            }
            
            media = MediaIoBaseUpload(
                io.BytesIO(file_bytes),
                mimetype=mime_type,
                resumable=True
            )
            
            file = service.files().create(
                body=file_metadata,
                media_body=media,
                fields='id, name, webViewLink, webContentLink'
            ).execute()
            
            return {
                'id': file.get('id'),
                'name': file.get('name'),
                'webViewLink': file.get('webViewLink'),
                'webContentLink': file.get('webContentLink'),
            }
            
        except Exception as e:
            print(f"Erro ao fazer upload de bytes para Google Drive: {e}")
            return None
    
    def delete_file(self, file_id: str) -> bool:
        """Remove um arquivo do Google Drive."""
        service = self._get_service()
        if not service:
            return False
        
        try:
            service.files().delete(fileId=file_id).execute()
            return True
        except Exception as e:
            print(f"Erro ao deletar arquivo do Google Drive: {e}")
            return False
    
    def delete_folder(self, folder_id: str) -> bool:
        """Remove uma pasta e todo seu conteúdo do Google Drive."""
        return self.delete_file(folder_id)
    
    def list_files(self, folder_id: str) -> List[Dict]:
        """Lista arquivos em uma pasta."""
        service = self._get_service()
        if not service:
            return []
        
        try:
            results = service.files().list(
                q=f"'{folder_id}' in parents and trashed=false",
                spaces='drive',
                fields='files(id, name, mimeType, size, webViewLink, webContentLink)',
                orderBy='name'
            ).execute()
            
            return results.get('files', [])
            
        except Exception as e:
            print(f"Erro ao listar arquivos: {e}")
            return []
    
    def get_or_create_protocol_folder(self, protocolo: str) -> Optional[str]:
        """
        Obtém ou cria a pasta do protocolo no Google Drive.
        
        Estrutura:
        📁 folder_id (raiz do banco)
        └── 📁 [protocolo]
            └── 📁 thumbnail/
        """
        # Criar pasta do protocolo
        protocol_folder_id = self.create_folder(protocolo)
        if not protocol_folder_id:
            return None
        
        # Criar subpasta thumbnail
        self.create_folder("thumbnail", protocol_folder_id)
        
        return protocol_folder_id


# Instância singleton
google_drive_service = GoogleDriveService()
