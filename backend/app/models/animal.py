"""
LAUDSIS - Animal Model
Tabela: animals (Animais/Pacientes Veterinários)
"""

from sqlalchemy import Column, String, Text, BigInteger, ForeignKey, Boolean, Date, DateTime, Numeric, Enum
from sqlalchemy.orm import relationship
from app.models.base import BaseModel
import enum


class Gender(str, enum.Enum):
    """Sexo do animal."""
    MALE = "M"       # Macho
    FEMALE = "F"     # Fêmea
    UNKNOWN = "U"    # Indefinido


class Animal(BaseModel):
    """
    Animais (pacientes veterinários).
    
    Um animal pertence a uma clínica e pode ter um tutor.
    Possui histórico de alterações (animal_logs) e observações.
    """
    __tablename__ = "animals"
    
    # Dados básicos
    name = Column(String(100), nullable=False, index=True)
    
    # Espécie e raça
    species_id = Column(
        BigInteger, 
        ForeignKey("species.id", ondelete="RESTRICT"), 
        nullable=False,
        index=True
    )
    breed_id = Column(
        BigInteger, 
        ForeignKey("breeds.id", ondelete="SET NULL"), 
        nullable=True
    )
    
    # Tutor (dono)
    tutor_id = Column(
        BigInteger, 
        ForeignKey("tutors.id", ondelete="SET NULL"), 
        nullable=True,
        index=True
    )
    
    # Características
    gender = Column(
        Enum(Gender, name="gender_enum", create_type=False),
        default=Gender.UNKNOWN
    )
    birth_date = Column(Date, nullable=True)
    weight = Column(Numeric(6, 2), nullable=True)  # Peso em kg
    color = Column(String(50), nullable=True)
    microchip = Column(String(50), nullable=True)
    notes = Column(Text, nullable=True)
    
    # Status
    is_active = Column(Boolean, default=True, index=True)
    deceased_at = Column(DateTime, nullable=True)  # Data de óbito
    
    # Clínica
    clinic_id = Column(
        BigInteger, 
        ForeignKey("clinics.id", ondelete="CASCADE"), 
        nullable=False,
        index=True
    )
    
    # Quem cadastrou
    created_by = Column(BigInteger, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    
    # Relacionamentos
    species = relationship("Species")
    breed = relationship("Breed")
    tutor = relationship("Tutor", back_populates="animals")
    clinic = relationship("Clinic", backref="animals")
    created_by_user = relationship("User", foreign_keys=[created_by])
    
    # Relacionamentos com logs e observações
    logs = relationship("AnimalLog", back_populates="animal", cascade="all, delete-orphan")
    observations = relationship("AnimalObservation", back_populates="animal", cascade="all, delete-orphan")
    
    def __repr__(self):
        return f"<Animal(id={self.id}, name='{self.name}', species_id={self.species_id})>"
