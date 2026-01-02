"""
LAUDSIS - File Upload Service
Serviço de upload e processamento de arquivos
"""

import os
import uuid
import shutil
from datetime import datetime
from pathlib import Path
from typing import Optional, Tuple
from fastapi import UploadFile

from app.core.config import settings


# Extensões permitidas por tipo
ALLOWED_EXTENSIONS = {
    "image": [".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp"],
    "document": [".pdf", ".doc", ".docx"],
    "dicom": [".dcm", ".dicom"],
}

# Tamanho máximo por tipo (em bytes)
MAX_SIZES = {
    "image": 10 * 1024 * 1024,      # 10 MB
    "document": 20 * 1024 * 1024,   # 20 MB
    "dicom": 100 * 1024 * 1024,     # 100 MB
}


def get_file_type(filename: str) -> Optional[str]:
    """
    Determina o tipo do arquivo pela extensão.
    
    Returns:
        'image', 'document', 'dicom' ou None se não permitido
    """
    ext = Path(filename).suffix.lower()
    
    for file_type, extensions in ALLOWED_EXTENSIONS.items():
        if ext in extensions:
            return file_type
    
    return None


def validate_file(file: UploadFile) -> Tuple[bool, str, Optional[str]]:
    """
    Valida um arquivo de upload.
    
    Returns:
        (is_valid, message, file_type)
    """
    if not file.filename:
        return False, "Arquivo sem nome", None
    
    file_type = get_file_type(file.filename)
    if not file_type:
        return False, "Tipo de arquivo não permitido", None
    
    # Verificar tamanho (se disponível)
    if file.size and file.size > MAX_SIZES.get(file_type, 0):
        max_mb = MAX_SIZES[file_type] / (1024 * 1024)
        return False, f"Arquivo muito grande. Máximo: {max_mb:.0f} MB", None
    
    return True, "OK", file_type


def generate_unique_filename(original_filename: str) -> str:
    """
    Gera um nome de arquivo único preservando a extensão.
    
    Formato: uuid_original.ext
    """
    ext = Path(original_filename).suffix.lower()
    unique_id = uuid.uuid4().hex[:12]
    timestamp = datetime.now().strftime("%Y%m%d")
    
    # Limpar nome original (remover caracteres especiais)
    base_name = Path(original_filename).stem
    safe_name = "".join(c for c in base_name if c.isalnum() or c in "-_")[:30]
    
    return f"{timestamp}_{unique_id}_{safe_name}{ext}"


def get_upload_path(file_type: str, clinic_id: int, laudo_id: int) -> Path:
    """
    Retorna o caminho para salvar o arquivo.
    
    Estrutura: uploads/clinic_{id}/laudos/{laudo_id}/{type}/
    """
    base_path = Path(settings.STORAGE_LOCAL_PATH)
    
    upload_path = base_path / f"clinic_{clinic_id}" / "laudos" / str(laudo_id) / file_type
    upload_path.mkdir(parents=True, exist_ok=True)
    
    return upload_path


async def save_upload(
    file: UploadFile, 
    clinic_id: int, 
    laudo_id: int
) -> Tuple[bool, str, dict]:
    """
    Salva um arquivo de upload.
    
    Returns:
        (success, message, file_info)
    """
    # Validar arquivo
    is_valid, message, file_type = validate_file(file)
    if not is_valid:
        return False, message, {}
    
    # Gerar nome único
    unique_filename = generate_unique_filename(file.filename)
    
    # Obter caminho
    upload_path = get_upload_path(file_type, clinic_id, laudo_id)
    file_path = upload_path / unique_filename
    
    try:
        # Salvar arquivo
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        
        # Obter tamanho real
        file_size = file_path.stat().st_size
        
        # Gerar URL relativa
        relative_path = str(file_path.relative_to(Path(settings.STORAGE_LOCAL_PATH)))
        
        file_info = {
            "filename": unique_filename,
            "original_filename": file.filename,
            "file_type": file_type,
            "mime_type": file.content_type,
            "file_size": file_size,
            "file_path": relative_path,
            "full_path": str(file_path),
        }
        
        return True, "Arquivo salvo com sucesso", file_info
        
    except Exception as e:
        return False, f"Erro ao salvar arquivo: {str(e)}", {}


async def delete_file(file_path: str) -> bool:
    """
    Remove um arquivo do storage.
    """
    try:
        full_path = Path(settings.STORAGE_LOCAL_PATH) / file_path
        if full_path.exists():
            full_path.unlink()
            return True
    except Exception:
        pass
    
    return False


def get_file_url(file_path: str) -> str:
    """
    Retorna a URL pública de um arquivo.
    """
    # Em produção, isso seria uma URL do S3, CDN, etc.
    # Por hora, retornamos a URL da API
    return f"/api/uploads/{file_path}"
