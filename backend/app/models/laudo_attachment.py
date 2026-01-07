"""
LAUDSIS - Laudo Attachment Model
Tabela: laudo_attachments (Anexos de Laudos)
"""

from sqlalchemy import Column, String, BigInteger, ForeignKey, Enum
from sqlalchemy.orm import relationship
from app.models.base import BaseModel
import enum


class AttachmentType(str, enum.Enum):
    """Tipo de anexo."""
    IMAGE = "image"       # Imagem comum (jpg, png)
    DOCUMENT = "document" # Documento (pdf, doc)
    DICOM = "dicom"       # Arquivo DICOM


class LaudoAttachment(BaseModel):
    """
    Anexos de laudos (imagens, documentos, arquivos DICOM).
    
    Suporta armazenamento local, MinIO ou Google Drive.
    """
    __tablename__ = "laudo_attachments"
    
    # Laudo
    laudo_id = Column(
        BigInteger, 
        ForeignKey("laudos.id", ondelete="CASCADE"), 
        nullable=False,
        index=True
    )
    
    # Informações do arquivo
    filename = Column(String(255), nullable=False)      # Nome gerado (único)
    original_name = Column(String(255), nullable=False)  # Nome original do arquivo
    mime_type = Column(String(100), nullable=False)
    size = Column(BigInteger, nullable=False)            # Tamanho em bytes
    
    # Caminhos
    path = Column(String(500), nullable=False)           # Caminho do arquivo
    thumbnail_path = Column(String(500), nullable=True)  # Caminho do thumbnail
    preview_path = Column(String(500), nullable=True)    # Caminho do preview FullHD
    
    # Tipo
    type = Column(
        Enum(AttachmentType, name="attachment_type_enum", create_type=False),
        default=AttachmentType.DOCUMENT,
        index=True
    )
    
    # Storage
    storage_disk = Column(String(50), default="local")   # local, minio, google
    external_id = Column(String(255), nullable=True)     # ID externo (Google Drive, etc)
    
    # Quem enviou
    uploaded_by = Column(BigInteger, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    
    # Relacionamentos
    laudo = relationship("Laudo", back_populates="attachments")
    uploaded_by_user = relationship("User")
    
    def __repr__(self):
        return f"<LaudoAttachment(id={self.id}, filename='{self.filename}', type='{self.type}')>"
