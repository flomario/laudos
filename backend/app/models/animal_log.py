"""
LAUDSIS - Animal Log Model
Tabela: animal_logs (Histórico de Alterações em Animais)
"""

from sqlalchemy import Column, String, Text, BigInteger, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime
from app.db.database import Base


class AnimalLog(Base):
    """
    Histórico de alterações em animais (auditoria).
    
    Registra toda alteração feita em um animal:
    - Qual campo foi alterado
    - Valor anterior
    - Valor novo
    - Quem alterou e quando
    """
    __tablename__ = "animal_logs"
    
    id = Column(BigInteger, primary_key=True, autoincrement=True)
    
    # Animal alterado
    animal_id = Column(
        BigInteger, 
        ForeignKey("animals.id", ondelete="CASCADE"), 
        nullable=False,
        index=True
    )
    
    # Usuário que fez a alteração
    user_id = Column(BigInteger, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    user_name = Column(String(255), nullable=True)  # Backup do nome do usuário
    
    # Detalhes da alteração
    action = Column(String(50), nullable=False)  # 'created', 'updated'
    field_name = Column(String(255), nullable=True)
    old_value = Column(Text, nullable=True)
    new_value = Column(Text, nullable=True)
    
    # Timestamp
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    
    # Relacionamentos
    animal = relationship("Animal", back_populates="logs")
    user = relationship("User")
    
    def __repr__(self):
        return f"<AnimalLog(animal_id={self.animal_id}, action='{self.action}', field='{self.field_name}')>"
