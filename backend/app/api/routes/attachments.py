"""
LAUDSIS - Attachments Routes
Rotas para upload e gerenciamento de anexos de laudos
Suporta Google Drive e storage local
"""

import os
import tempfile
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from fastapi.responses import FileResponse, RedirectResponse
from sqlalchemy.orm import Session
from pathlib import Path

from app.db.database import get_db
from app.core.config import settings
from app.core.deps import get_current_user
from app.models import Laudo, LaudoAttachment, AttachmentType, User, UserType
from app.services.upload import save_upload, delete_file, validate_file, generate_unique_filename
from app.services.google_drive import google_drive_service
from app.services.dicom import DicomProcessor
from app.services.image import ImageProcessor
from pydantic import BaseModel
from datetime import datetime

router = APIRouter(prefix="/attachments", tags=["Anexos"])


# Helper to build image URL from file ID (uses proxy to bypass CORS)
def build_drive_url(external_id: str | None) -> str | None:
    if not external_id:
        return None
    # Use proxy endpoint to bypass CORS restrictions
    return f"/api/attachments/image/{external_id}"


class AttachmentResponse(BaseModel):
    """Schema de resposta de anexo."""
    id: int
    laudo_id: int
    filename: str
    original_name: str
    type: str
    mime_type: str
    size: int
    path: str
    thumbnail_path: str | None = None
    preview_path: str | None = None
    storage_disk: str
    external_id: str | None = None
    uploaded_by: int | None = None
    created_at: datetime
    # URLs geradas
    file_url: str | None = None
    thumbnail_url: str | None = None
    preview_url: str | None = None
    
    class Config:
        from_attributes = True


class AttachmentListResponse(BaseModel):
    items: List[AttachmentResponse]
    total: int


@router.post("/laudo/{laudo_id}", response_model=List[AttachmentResponse])
async def upload_attachments(
    laudo_id: int,
    files: List[UploadFile] = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Upload de múltiplos anexos para um laudo.
    
    - Se Google Drive configurado: salva no Drive na pasta do protocolo
    - Senão: salva localmente
    - Para DICOM: processa e gera thumbnail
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
    
    # Determinar se usa Google Drive
    use_google_drive = google_drive_service.is_configured()
    protocol_folder_id = None
    thumbnail_folder_id = None
    preview_folder_id = None
    
    if use_google_drive:
        # Criar pasta do protocolo no Google Drive
        protocol_folder_id = google_drive_service.get_or_create_protocol_folder(laudo.protocolo)
        if protocol_folder_id:
            thumbnail_folder_id = google_drive_service.find_folder("thumbnail", protocol_folder_id)
            # Criar pasta preview se não existir
            preview_folder_id = google_drive_service.create_folder("preview", protocol_folder_id)
    
    results = []
    errors = []
    
    for file in files:
        # Validar arquivo
        is_valid, message, file_type = validate_file(file)
        
        if not is_valid:
            errors.append(f"{file.filename}: {message}")
            continue
        
        try:
            attachment = await process_single_upload(
                file=file,
                file_type=file_type,
                laudo=laudo,
                user=current_user,
                db=db,
                use_google_drive=use_google_drive,
                protocol_folder_id=protocol_folder_id,
                thumbnail_folder_id=thumbnail_folder_id,
                preview_folder_id=preview_folder_id
            )
            results.append(AttachmentResponse.model_validate(attachment))
        except Exception as e:
            errors.append(f"{file.filename}: {str(e)}")
    
    db.commit()
    
    if errors and not results:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"errors": errors}
        )
    
    return results


async def process_single_upload(
    file: UploadFile,
    file_type: str,
    laudo: Laudo,
    user: User,
    db: Session,
    use_google_drive: bool,
    protocol_folder_id: str | None,
    thumbnail_folder_id: str | None,
    preview_folder_id: str | None
) -> LaudoAttachment:
    """Processa upload de um único arquivo."""
    
    unique_filename = generate_unique_filename(file.filename)
    content = await file.read()
    
    # Determinar tipo de anexo
    attachment_type = AttachmentType.DOCUMENT
    if file_type == "image":
        attachment_type = AttachmentType.IMAGE
    elif file_type == "dicom":
        attachment_type = AttachmentType.DICOM
    
    temp_path = None
    
    try:
        # Criar arquivo temporário
        ext = os.path.splitext(unique_filename)[1]
        with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as temp_file:
            temp_file.write(content)
            temp_path = temp_file.name
        
        if use_google_drive and protocol_folder_id:
            # Upload para Google Drive
            return await upload_to_google_drive(
                temp_path=temp_path,
                unique_filename=unique_filename,
                content=content,
                file=file,
                file_type=file_type,
                attachment_type=attachment_type,
                laudo=laudo,
                user=user,
                db=db,
                protocol_folder_id=protocol_folder_id,
                thumbnail_folder_id=thumbnail_folder_id,
                preview_folder_id=preview_folder_id
            )
        else:
            # Upload local
            return await upload_to_local(
                file=file,
                laudo=laudo,
                user=user,
                db=db,
                file_type=file_type,
                attachment_type=attachment_type
            )
    finally:
        # Limpar arquivo temporário
        if temp_path and os.path.exists(temp_path):
            os.unlink(temp_path)


async def upload_to_google_drive(
    temp_path: str,
    unique_filename: str,
    content: bytes,
    file: UploadFile,
    file_type: str,
    attachment_type: AttachmentType,
    laudo: Laudo,
    user: User,
    db: Session,
    protocol_folder_id: str,
    thumbnail_folder_id: str | None,
    preview_folder_id: str | None
) -> LaudoAttachment:
    """Faz upload para Google Drive."""
    
    # Upload arquivo principal
    upload_result = google_drive_service.upload_file(
        file_path=temp_path,
        folder_id=protocol_folder_id,
        filename=unique_filename,
        mime_type=file.content_type
    )
    
    if not upload_result:
        raise Exception("Erro ao fazer upload para Google Drive")
    
    thumbnail_path = None
    thumbnail_external_id = None
    preview_path = None
    
    # Processar DICOM
    if file_type == "dicom":
        try:
            processor = DicomProcessor()
            dicom_result = processor.process(temp_path, laudo.id)
            
            # Upload HD preview (WebP)
            if dicom_result.get("preview_path") and preview_folder_id:
                preview_result = google_drive_service.upload_file(
                    file_path=dicom_result["preview_path"],
                    folder_id=preview_folder_id,
                    filename=f"{os.path.splitext(unique_filename)[0]}_preview.webp",
                    mime_type="image/webp"
                )
                if preview_result:
                    preview_path = f"drive://{preview_result.get('id')}"
                
                # Limpar preview local
                if os.path.exists(dicom_result["preview_path"]):
                    os.unlink(dicom_result["preview_path"])
            
            # Upload thumbnail (WebP, 200px)
            if dicom_result.get("thumbnail_path") and thumbnail_folder_id:
                thumb_result = google_drive_service.upload_file(
                    file_path=dicom_result["thumbnail_path"],
                    folder_id=thumbnail_folder_id,
                    filename=f"{os.path.splitext(unique_filename)[0]}_thumb.webp",
                    mime_type="image/webp"
                )
                if thumb_result:
                    thumbnail_path = f"drive://{thumb_result.get('id')}"
                    thumbnail_external_id = thumb_result.get("id")
                
                # Limpar thumbnail local
                if os.path.exists(dicom_result["thumbnail_path"]):
                    os.unlink(dicom_result["thumbnail_path"])
                    
        except Exception as e:
            print(f"Aviso: Erro ao processar DICOM: {e}")
    
    # Processar imagens JPG/PNG
    elif file_type == "image":
        try:
            processor = ImageProcessor()
            image_result = processor.process(temp_path, laudo.id)
            
            # Upload HD preview (WebP)
            if image_result.get("preview_path") and preview_folder_id:
                preview_result = google_drive_service.upload_file(
                    file_path=image_result["preview_path"],
                    folder_id=preview_folder_id,
                    filename=f"{os.path.splitext(unique_filename)[0]}_preview.webp",
                    mime_type="image/webp"
                )
                if preview_result:
                    preview_path = f"drive://{preview_result.get('id')}"
                
                # Limpar preview local
                if os.path.exists(image_result["preview_path"]):
                    os.unlink(image_result["preview_path"])
            
            # Upload thumbnail (WebP, 200px)
            if image_result.get("thumbnail_path") and thumbnail_folder_id:
                thumb_result = google_drive_service.upload_file(
                    file_path=image_result["thumbnail_path"],
                    folder_id=thumbnail_folder_id,
                    filename=f"{os.path.splitext(unique_filename)[0]}_thumb.webp",
                    mime_type="image/webp"
                )
                if thumb_result:
                    thumbnail_path = f"drive://{thumb_result.get('id')}"
                    thumbnail_external_id = thumb_result.get("id")
                
                # Limpar thumbnail local
                if os.path.exists(image_result["thumbnail_path"]):
                    os.unlink(image_result["thumbnail_path"])
                    
        except Exception as e:
            print(f"Aviso: Erro ao processar imagem: {e}")
    
    # Criar registro no banco
    attachment = LaudoAttachment(
        laudo_id=laudo.id,
        filename=unique_filename,
        original_name=file.filename,
        mime_type=file.content_type or "application/octet-stream",
        size=len(content),
        path=f"drive://{upload_result['id']}",
        thumbnail_path=thumbnail_path,
        preview_path=preview_path,
        type=attachment_type,
        storage_disk="google",
        external_id=upload_result["id"],
        uploaded_by=user.id
    )
    
    db.add(attachment)
    db.flush()
    
    return attachment


async def upload_to_local(
    file: UploadFile,
    laudo: Laudo,
    user: User,
    db: Session,
    file_type: str,
    attachment_type: AttachmentType
) -> LaudoAttachment:
    """Faz upload para storage local."""
    
    # Reset file pointer
    await file.seek(0)
    
    success, msg, file_info = await save_upload(
        file, laudo.clinic_id, laudo.id
    )
    
    if not success:
        raise Exception(msg)
    
    attachment = LaudoAttachment(
        laudo_id=laudo.id,
        filename=file_info["filename"],
        original_name=file_info["original_filename"],
        mime_type=file_info["mime_type"],
        size=file_info["file_size"],
        path=file_info["file_path"],
        type=attachment_type,
        storage_disk="local",
        uploaded_by=user.id
    )
    
    db.add(attachment)
    db.flush()
    
    return attachment


@router.get("/laudo/{laudo_id}", response_model=AttachmentListResponse)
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
    
    
    
    # Build response with URLs
    items = []
    for att in attachments:
        data = {
            "id": att.id,
            "laudo_id": att.laudo_id,
            "filename": att.filename,
            "original_name": att.original_name,
            "type": att.type.value if hasattr(att.type, 'value') else str(att.type),
            "mime_type": att.mime_type,
            "size": att.size,
            "path": att.path,
            "thumbnail_path": att.thumbnail_path,
            "preview_path": getattr(att, 'preview_path', None),
            "storage_disk": att.storage_disk,
            "external_id": att.external_id,
            "uploaded_by": att.uploaded_by,
            "created_at": att.created_at,
            # Build URLs from external_id and paths
            "file_url": build_drive_url(att.external_id) if att.storage_disk == "google" else None,
            "thumbnail_url": None,
            "preview_url": None,
        }
        
        # Extract thumbnail URL from thumbnail_path if it's a drive:// path
        if att.thumbnail_path and att.thumbnail_path.startswith("drive://"):
            thumb_id = att.thumbnail_path.replace("drive://", "")
            data["thumbnail_url"] = build_drive_url(thumb_id)
        
        # Extract preview URL from preview_path if available
        preview_path = getattr(att, 'preview_path', None)
        if preview_path and preview_path.startswith("drive://"):
            preview_id = preview_path.replace("drive://", "")
            data["preview_url"] = build_drive_url(preview_id)
        
        # Fallback: use file_url as preview if no separate preview
        if not data["preview_url"] and data["file_url"]:
            data["preview_url"] = data["file_url"]
        
        items.append(AttachmentResponse(**data))
    
    return AttachmentListResponse(
        items=items,
        total=len(items)
    )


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
    
    # Google Drive: redirecionar para link de download
    if attachment.storage_disk == "google" and attachment.external_id:
        # Gerar URL de download direto
        download_url = f"https://drive.google.com/uc?export=download&id={attachment.external_id}"
        return RedirectResponse(url=download_url, status_code=307)
    
    # Local: retornar arquivo
    file_path = Path(settings.STORAGE_LOCAL_PATH) / attachment.path
    
    if not file_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Arquivo não encontrado no servidor"
        )
    
    return FileResponse(
        path=str(file_path),
        filename=attachment.original_name,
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
    
    # Remover arquivos do Google Drive (principal, thumbnail e preview)
    if attachment.storage_disk == "google":
        # Delete main file
        if attachment.external_id:
            try:
                google_drive_service.delete_file(attachment.external_id)
            except Exception as e:
                print(f"Erro ao deletar arquivo principal: {e}")
        
        # Delete thumbnail (extract ID from drive://xxx format)
        if attachment.thumbnail_path and attachment.thumbnail_path.startswith("drive://"):
            thumb_id = attachment.thumbnail_path.replace("drive://", "")
            try:
                google_drive_service.delete_file(thumb_id)
            except Exception as e:
                print(f"Erro ao deletar thumbnail: {e}")
        
        # Delete preview (extract ID from drive://xxx format)
        if attachment.preview_path and attachment.preview_path.startswith("drive://"):
            preview_id = attachment.preview_path.replace("drive://", "")
            try:
                google_drive_service.delete_file(preview_id)
            except Exception as e:
                print(f"Erro ao deletar preview: {e}")
    else:
        await delete_file(attachment.path)
    
    # Remover registro do banco
    db.delete(attachment)
    db.commit()
    
    return {"message": "Anexo removido com sucesso"}


@router.get("/image/{file_id}")
async def proxy_drive_image(file_id: str):
    """
    Proxy para imagens do Google Drive.
    Resolve problemas de CORS ao carregar imagens em tags <img>.
    Nota: Sem autenticação pois tags <img> não enviam headers.
    """
    import httpx
    
    try:
        # URL do Google Drive para visualização
        drive_url = f"https://drive.google.com/uc?export=view&id={file_id}"
        
        async with httpx.AsyncClient(follow_redirects=True, timeout=30.0) as client:
            response = await client.get(drive_url)
            
            if response.status_code != 200:
                raise HTTPException(
                    status_code=response.status_code,
                    detail="Erro ao buscar imagem do Google Drive"
                )
            
            # Determinar content-type
            content_type = response.headers.get("content-type", "image/jpeg")
            
            from fastapi.responses import Response
            return Response(
                content=response.content,
                media_type=content_type,
                headers={
                    "Cache-Control": "public, max-age=86400",  # Cache 24h
                    "Access-Control-Allow-Origin": "*"
                }
            )
    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail="Timeout ao buscar imagem do Google Drive"
        )
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Erro ao buscar imagem: {str(e)}"
        )
