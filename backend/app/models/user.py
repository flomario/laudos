"""
LAUDSIS - User Model
Tabela: users (Usuários do Sistema)
"""

from sqlalchemy import Column, String, Boolean, BigInteger, ForeignKey, DateTime, Enum
from sqlalchemy.orm import relationship
from app.models.base import BaseModel
import enum


class UserType(str, enum.Enum):
    """Tipos de usuário do sistema."""
    SUPER = "super"    # Super administrador (acesso total)
    ADMIN = "admin"    # Administrador de clínica
    USER = "user"      # Usuário comum/colaborador


class PersonType(str, enum.Enum):
    """Tipo de pessoa."""
    PF = "PF"      # Pessoa Física
    PJ = "PJ"      # Pessoa Jurídica
    CRMV = "CRMV"  # Veterinário (com CRMV)


class User(BaseModel):
    """
    Usuários do sistema.
    
    Pode ser:
    - Super: acesso total ao sistema
    - Admin: administra uma clínica específica
    - User: colaborador comum
    """
    __tablename__ = "users"
    
    # Dados de login
    name = Column(String(255), nullable=False)
    username = Column(String(255), nullable=False, unique=True, index=True)
    email = Column(String(255), nullable=False, unique=True, index=True)
    email_verified_at = Column(DateTime, nullable=True)
    password = Column(String(255), nullable=False)  # Hash bcrypt
    
    # Dados pessoais
    full_name = Column(String(255), nullable=True)
    phone = Column(String(20), nullable=True)
    
    # Tipo de usuário e pessoa
    user_type = Column(
        Enum(UserType, name="user_type_enum", create_type=False),
        default=UserType.USER,
        index=True
    )
    person_type = Column(
        Enum(PersonType, name="person_type_enum", create_type=False),
        default=PersonType.PF
    )
    
    # Documentos
    cpf = Column(String(14), nullable=True)
    cnpj = Column(String(18), nullable=True)
    crmv = Column(String(15), nullable=True)
    
    # Vínculo com clínica
    clinic_id = Column(BigInteger, ForeignKey("clinics.id", ondelete="SET NULL"), nullable=True, index=True)
    
    # Status e controle
    is_active = Column(Boolean, default=True, index=True)
    must_change_password = Column(Boolean, default=False)
    temp_password = Column(String(255), nullable=True)  # Senha temporária (hash)
    last_login = Column(DateTime, nullable=True)
    remember_token = Column(String(100), nullable=True)
    
    # Relacionamentos
    clinic = relationship("Clinic", backref="users")
    
    def __repr__(self):
        return f"<User(id={self.id}, username='{self.username}', type='{self.user_type}')>"
    
    @property
    def is_super(self) -> bool:
        """Verifica se é super administrador."""
        return self.user_type == UserType.SUPER
    
    @property
    def is_admin(self) -> bool:
        """Verifica se é administrador de clínica."""
        return self.user_type == UserType.ADMIN
    
    @property
    def is_admin_or_super(self) -> bool:
        """Verifica se é admin ou super."""
        return self.user_type in (UserType.SUPER, UserType.ADMIN)
