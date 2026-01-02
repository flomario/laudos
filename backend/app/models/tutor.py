"""
LAUDSIS - Tutor Model
Tabela: tutors (Tutores/Donos de Animais)
"""

from sqlalchemy import Column, String, Text, BigInteger, ForeignKey
from sqlalchemy.orm import relationship
from app.models.base import BaseModel


class Tutor(BaseModel):
    """
    Tutores (donos) de animais.
    
    O CPF é único globalmente para permitir compartilhamento entre clínicas.
    Um tutor pode ter vários animais.
    """
    __tablename__ = "tutors"
    
    # Dados pessoais
    name = Column(String(100), nullable=False, index=True)
    cpf = Column(String(14), nullable=True, unique=True, index=True)  # Único global!
    
    # Contato
    phone = Column(String(15), nullable=False)
    phone2 = Column(String(15), nullable=True)
    email = Column(String(100), nullable=True)
    
    # Endereço
    address = Column(String(255), nullable=True)
    city = Column(String(100), nullable=True)
    state = Column(String(2), nullable=True)
    
    # Observações
    notes = Column(Text, nullable=True)
    
    # Clínica de origem (onde foi cadastrado primeiro)
    clinic_id = Column(BigInteger, ForeignKey("clinics.id", ondelete="SET NULL"), nullable=True, index=True)
    
    # Relacionamentos
    clinic = relationship("Clinic", backref="tutors")
    animals = relationship("Animal", back_populates="tutor")
    
    def __repr__(self):
        return f"<Tutor(id={self.id}, name='{self.name}', cpf='{self.cpf}')>"
