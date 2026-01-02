"""
LAUDSIS - Attachments Routes
Rotas para upload e gerenciamento de anexos de laudos
"""

from typing import List
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from pathlib import Path

from app.db.database import get_db
from app.core.config import settings
from app.core.deps import get_current_user
from app.models import Laudo, LaudoAttachment, User, UserType
from app.services.upload import save_upload, delete_file, validate_file
from pydantic import BaseModel
from datetime import datetime

router = APIRouter(prefix="/attachments", tags=["Anexos"])


class AttachmentResponse(BaseModel):
    """Schema de resposta de anexo."""
    id: int
    laudo_id: int
    filename: str
    original_filename: str
    file_type: str
    mime_type: str
    file_size: int
    file_path: str
    description: str | None = None
    uploaded_by: int | None = None
    created_at: datetime
    
    class Config:
        from_attributes = True


@router.post("/laudo/{laudo_id}", response_model=List[AttachmentResponse])
async def upload_attachments(
    laudo_id: int,
    files: List[UploadFile] = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Upload de múltiplos anexos para um laudo.
    
    Aceita: JPG, PNG, GIF, PDF, DOC, DOCX, DCM
    """
    # Verificar se laudo existe
    laudo = db.query(Laudo).filter(Laudo.id == laudo_id).first()
    
    if not laudo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Laudo não encontrado"
        )
    
    # Verificar acesso
    if current_user.user_type != UserType.SUPER:
        if laudo.clinic_id != current_user.clinic_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Acesso negado"
            )
    
    results = []
    errors = []
    
    for file in files:
        # Validar arquivo
        is_valid, message, file_type = validate_file(file)
        
        if not is_valid:
            errors.append(f"{file.filename}: {message}")
            continue
        
        # Salvar arquivo
        success, msg, file_info = await save_upload(
            file, laudo.clinic_id, laudo_id
        )
        
        if not success:
            errors.append(f"{file.filename}: {msg}")
            continue
        
        # Criar registro no banco
        attachment = LaudoAttachment(
            laudo_id=laudo_id,
            filename=file_info["filename"],
            original_filename=file_info["original_filename"],
            file_type=file_info["file_type"],
            mime_type=file_info["mime_type"],
            file_size=file_info["file_size"],
            file_path=file_info["file_path"],
            uploaded_by=current_user.id
        )
        
        db.add(attachment)
        db.flush()
        
        results.append(AttachmentResponse.model_validate(attachment))
    
    db.commit()
    
    if errors and not results:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"errors": errors}
        )
    
    return results


@router.get("/laudo/{laudo_id}", response_model=List[AttachmentResponse])
async def list_attachments(
    laudo_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Lista anexos de um laudo."""
    laudo = db.query(Laudo).filter(Laudo.id == laudo_id).first()
    
    if not laudo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Laudo não encontrado"
        )
    
    # Verificar acesso
    if current_user.user_type != UserType.SUPER:
        if laudo.clinic_id != current_user.clinic_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Acesso negado"
            )
    
    attachments = db.query(LaudoAttachment).filter(
        LaudoAttachment.laudo_id == laudo_id
    ).order_by(LaudoAttachment.created_at.desc()).all()
    
    return [AttachmentResponse.model_validate(a) for a in attachments]


@router.get("/{attachment_id}/download")
async def download_attachment(
    attachment_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Download de um anexo."""
    attachment = db.query(LaudoAttachment).filter(
        LaudoAttachment.id == attachment_id
    ).first()
    
    if not attachment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Anexo não encontrado"
        )
    
    # Verificar acesso via laudo
    laudo = db.query(Laudo).filter(Laudo.id == attachment.laudo_id).first()
    
    if current_user.user_type != UserType.SUPER:
        if laudo.clinic_id != current_user.clinic_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Acesso negado"
            )
    
    # Construir caminho completo
    file_path = Path(settings.STORAGE_LOCAL_PATH) / attachment.file_path
    
    if not file_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Arquivo não encontrado no servidor"
        )
    
    return FileResponse(
        path=str(file_path),
        filename=attachment.original_filename,
        media_type=attachment.mime_type
    )


@router.delete("/{attachment_id}")
async def delete_attachment(
    attachment_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Remove um anexo."""
    attachment = db.query(LaudoAttachment).filter(
        LaudoAttachment.id == attachment_id
    ).first()
    
    if not attachment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Anexo não encontrado"
        )
    
    # Verificar acesso via laudo
    laudo = db.query(Laudo).filter(Laudo.id == attachment.laudo_id).first()
    
    if current_user.user_type != UserType.SUPER:
        if laudo.clinic_id != current_user.clinic_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Acesso negado"
            )
    
    # Remover arquivo físico
    await delete_file(attachment.file_path)
    
    # Remover registro do banco
    db.delete(attachment)
    db.commit()
    
    return {"message": "Anexo removido com sucesso"}
