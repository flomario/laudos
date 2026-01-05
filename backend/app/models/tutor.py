"""
LAUDSIS - Tutor Model
Tabela: tutors (Tutores/Donos de Animais)
"""

from sqlalchemy import Column, String, Text, BigInteger, ForeignKey, Boolean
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
    
    # Documento (RG/CNH)
    document_number = Column(String(20), nullable=True)
    document_issuer = Column(String(20), nullable=True)  # SSP, DETRAN, etc
    document_uf = Column(String(2), nullable=True)
    
    # Contato
    phone = Column(String(15), nullable=False, unique=True, index=True)  # Único!
    phone2 = Column(String(15), nullable=True)
    email = Column(String(100), nullable=True, unique=True, index=True)  # Único!
    
    # Endereço
    cep = Column(String(9), nullable=True)
    address = Column(String(255), nullable=True)  # Logradouro
    neighborhood = Column(String(100), nullable=True)  # Bairro
    number = Column(String(20), nullable=True)
    complement = Column(String(100), nullable=True)
    city = Column(String(100), nullable=True)
    state = Column(String(2), nullable=True)
    
    # Status
    is_active = Column(Boolean, default=True, nullable=False)
    
    # Clínica de origem (onde foi cadastrado primeiro)
    clinic_id = Column(BigInteger, ForeignKey("clinics.id", ondelete="SET NULL"), nullable=True, index=True)
    
    # Relacionamentos
    clinic = relationship("Clinic", backref="tutors")
    animals = relationship("Animal", back_populates="tutor")
    observations = relationship("TutorObservation", back_populates="tutor", order_by="desc(TutorObservation.created_at)")
    clinics = relationship("Clinic", secondary="clinic_tutor", viewonly=True)
    
    def __repr__(self):
        return f"<Tutor(id={self.id}, name='{self.name}', cpf='{self.cpf}')>"
