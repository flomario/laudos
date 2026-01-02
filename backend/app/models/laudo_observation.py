"""
LAUDSIS - Laudo Observation Model
Tabela: laudo_observations (Observações/Comentários em Laudos)
"""

from sqlalchemy import Column, Text, BigInteger, ForeignKey
from sqlalchemy.orm import relationship
from app.models.base import BaseModel


class LaudoObservation(BaseModel):
    """
    Observações/comentários em laudos.
    
    Permite que usuários adicionem comentários e notas a um laudo.
    """
    __tablename__ = "laudo_observations"
    
    # Laudo
    laudo_id = Column(
        BigInteger, 
        ForeignKey("laudos.id", ondelete="CASCADE"), 
        nullable=False,
        index=True
    )
    
    # Conteúdo
    content = Column(Text, nullable=False)
    
    # Quem criou
    created_by = Column(BigInteger, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    
    # Relacionamentos
    laudo = relationship("Laudo", back_populates="laudo_observations")
    created_by_user = relationship("User")
    
    def __repr__(self):
        return f"<LaudoObservation(id={self.id}, laudo_id={self.laudo_id})>"
