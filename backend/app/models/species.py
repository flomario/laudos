"""
LAUDSIS - Species Model
Tabela: species (Espécies de Animais)
"""

from sqlalchemy import Column, String
from sqlalchemy.orm import relationship
from app.models.base import BaseModel


class Species(BaseModel):
    """
    Espécies de animais.
    
    Exemplos: Canina, Felina, Ave, Réptil, etc.
    São dados compartilhados entre todas as clínicas.
    """
    __tablename__ = "species"
    
    name = Column(String(255), nullable=False, unique=True)
    
    # Relacionamento com raças
    breeds = relationship("Breed", back_populates="species", cascade="all, delete-orphan")
    
    def __repr__(self):
        return f"<Species(id={self.id}, name='{self.name}')>"
