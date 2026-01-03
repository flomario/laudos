"""
LAUDSIS - Clinic Model
Tabela: clinics (Clínicas Veterinárias)
"""

from sqlalchemy import Column, String, Boolean
from app.models.base import BaseModel


class Clinic(BaseModel):
    """
    Clínicas veterinárias cadastradas no sistema.
    
    Uma clínica pode ter vários usuários e é o tenant principal do sistema.
    """
    __tablename__ = "clinics"
    
    # Dados da clínica
    name = Column(String(255), nullable=False, index=True)
    cnpj = Column(String(18), nullable=True)
    
    # Endereço
    address = Column(String(255), nullable=True)
    city = Column(String(255), nullable=True)
    state = Column(String(2), nullable=True)
    
    # Contato
    phone = Column(String(20), nullable=True)
    email = Column(String(255), nullable=True)
    
    # Status
    is_active = Column(Boolean, default=True, index=True)
    is_main = Column(Boolean, default=False, index=True)  # Clínica principal
    
    def __repr__(self):
        return f"<Clinic(id={self.id}, name='{self.name}')>"
