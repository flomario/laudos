"""
LAUDSIS - Exam Type Model
Tabela: exam_types (Tipos de Exames Veterinários)
"""

from sqlalchemy import Column, String, Text, BigInteger, ForeignKey, Boolean
from sqlalchemy.orm import relationship
from app.models.base import BaseModel


class ExamType(BaseModel):
    """
    Tipos de exames veterinários.
    
    Exemplos: Ultrassonografia, Raio-X, Hemograma, etc.
    Cada clínica pode ter seus próprios tipos de exame.
    """
    __tablename__ = "exam_types"
    
    name = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True, index=True)
    
    # Template para laudos
    template_content = Column(Text, nullable=True)  # HTML do template
    template_active = Column(Boolean, default=False)  # Se template está ativo
    
    # Clínica (se null, é global)
    clinic_id = Column(BigInteger, ForeignKey("clinics.id", ondelete="SET NULL"), nullable=True, index=True)
    
    # Quem criou
    created_by = Column(BigInteger, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    
    # Relacionamentos
    clinic = relationship("Clinic", backref="exam_types")
    created_by_user = relationship("User")
    
    def __repr__(self):
        return f"<ExamType(id={self.id}, name='{self.name}')>"
