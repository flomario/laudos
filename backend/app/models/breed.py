"""
LAUDSIS - Breed Model
Tabela: breeds (Raças de Animais)
"""

from sqlalchemy import Column, String, BigInteger, ForeignKey, UniqueConstraint
from sqlalchemy.orm import relationship
from app.models.base import BaseModel


class Breed(BaseModel):
    """
    Raças de animais, vinculadas a uma espécie.
    
    Exemplos: Labrador (Canina), Persa (Felina), etc.
    Uma raça pertence a exatamente uma espécie.
    O nome da raça é único dentro de cada espécie.
    """
    __tablename__ = "breeds"
    
    name = Column(String(255), nullable=False)
    species_id = Column(
        BigInteger, 
        ForeignKey("species.id", ondelete="RESTRICT"), 
        nullable=False,
        index=True
    )
    
    # Relacionamento com espécie
    species = relationship("Species", back_populates="breeds")
    
    # Constraint: nome único por espécie
    __table_args__ = (
        UniqueConstraint("name", "species_id", name="uq_breed_name_species"),
    )
    
    def __repr__(self):
        return f"<Breed(id={self.id}, name='{self.name}', species_id={self.species_id})>"
