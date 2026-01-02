"""
LAUDSIS - Animal Observation Model
Tabela: animal_observations (Observações sobre Animais)
"""

from sqlalchemy import Column, String, Text, BigInteger, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime
from app.db.database import Base


class AnimalObservation(Base):
    """
    Observações/notas sobre animais.
    
    Permite que usuários adicionem notas livres sobre um animal.
    """
    __tablename__ = "animal_observations"
    
    id = Column(BigInteger, primary_key=True, autoincrement=True)
    
    # Animal
    animal_id = Column(
        BigInteger, 
        ForeignKey("animals.id", ondelete="CASCADE"), 
        nullable=False,
        index=True
    )
    
    # Usuário que criou
    user_id = Column(BigInteger, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    user_name = Column(String(255), nullable=True)  # Backup do nome
    
    # Conteúdo
    content = Column(Text, nullable=False)
    
    # Timestamp
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    
    # Relacionamentos
    animal = relationship("Animal", back_populates="observations")
    user = relationship("User")
    
    def __repr__(self):
        return f"<AnimalObservation(animal_id={self.animal_id}, user_id={self.user_id})>"
