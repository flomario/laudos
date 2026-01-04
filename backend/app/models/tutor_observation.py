"""
LAUDSIS - TutorObservation Model
Tabela: tutor_observations (Observações dos Tutores)
"""

from sqlalchemy import Column, String, Text, BigInteger, ForeignKey
from sqlalchemy.orm import relationship
from app.models.base import BaseModel


class TutorObservation(BaseModel):
    """
    Observações do tutor.
    
    São imutáveis após criação - não podem ser editadas nem apagadas.
    Cada observação registra o momento e o usuário que a criou.
    """
    __tablename__ = "tutor_observations"
    
    # Conteúdo da observação
    content = Column(Text, nullable=False)
    
    # Tutor
    tutor_id = Column(BigInteger, ForeignKey("tutors.id", ondelete="CASCADE"), nullable=False, index=True)
    
    # Usuário que criou
    created_by_id = Column(BigInteger, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    
    # Relacionamentos
    tutor = relationship("Tutor", back_populates="observations")
    created_by = relationship("User")
    
    def __repr__(self):
        return f"<TutorObservation(id={self.id}, tutor_id={self.tutor_id})>"
