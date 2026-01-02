"""
LAUDSIS - Laudo Model
Tabela: laudos (Laudos de Exames Veterinários)
"""

from sqlalchemy import Column, String, Text, BigInteger, ForeignKey, DateTime, Enum
from sqlalchemy.orm import relationship
from app.models.base import BaseModel
import enum


class LaudoStatus(str, enum.Enum):
    """Status do laudo."""
    PENDENTE = "pendente"
    EM_ANDAMENTO = "em_andamento"
    CONCLUIDO = "concluido"


class LaudoPrioridade(str, enum.Enum):
    """Prioridade do laudo."""
    BAIXA = "baixa"
    MEDIA = "media"
    ALTA = "alta"


class Laudo(BaseModel):
    """
    Laudos de exames veterinários.
    
    Esta é a tabela principal do sistema.
    Cada laudo está vinculado a um animal, clínica e profissionais.
    """
    __tablename__ = "laudos"
    
    # Identificação
    titulo = Column(String(255), nullable=False)
    protocolo = Column(String(50), unique=True, index=True)  # Formato: AAAAMMDD-NNNNN
    
    # Conteúdo
    descricao = Column(Text, nullable=True)  # Anamnese/descrição
    resultado = Column(Text, nullable=True)
    observacoes = Column(Text, nullable=True)  # Campo legado
    
    # Status e prioridade
    status = Column(
        Enum(LaudoStatus, name="laudo_status_enum", create_type=False),
        default=LaudoStatus.PENDENTE,
        index=True
    )
    prioridade = Column(
        Enum(LaudoPrioridade, name="laudo_prioridade_enum", create_type=False),
        default=LaudoPrioridade.MEDIA,
        index=True
    )
    
    # Tipo de exame
    tipo_exame = Column(String(100), nullable=True)  # Campo texto legado
    exam_type_id = Column(BigInteger, ForeignKey("exam_types.id", ondelete="SET NULL"), nullable=True)
    
    # Clínica
    clinic_id = Column(BigInteger, ForeignKey("clinics.id", ondelete="SET NULL"), nullable=True, index=True)
    
    # Profissionais
    user_id = Column(BigInteger, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)  # Responsável
    created_by = Column(BigInteger, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)  # Criador
    requested_by = Column(BigInteger, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)  # Requisitante
    
    # Animal e Tutor
    animal_id = Column(BigInteger, ForeignKey("animals.id", ondelete="SET NULL"), nullable=True, index=True)
    tutor_id = Column(BigInteger, ForeignKey("tutors.id", ondelete="SET NULL"), nullable=True)
    
    # Campos legados (desnormalizados)
    paciente_nome = Column(String(100), nullable=True)
    paciente_especie = Column(String(50), nullable=True)
    paciente_raca = Column(String(50), nullable=True)
    tutor_nome = Column(String(100), nullable=True)
    tutor_telefone = Column(String(20), nullable=True)
    
    # Conclusão
    concluded_at = Column(DateTime, nullable=True)
    
    # Relacionamentos
    exam_type = relationship("ExamType")
    clinic = relationship("Clinic", backref="laudos")
    user = relationship("User", foreign_keys=[user_id])
    created_by_user = relationship("User", foreign_keys=[created_by])
    requested_by_user = relationship("User", foreign_keys=[requested_by])
    animal = relationship("Animal", backref="laudos")
    tutor = relationship("Tutor", backref="laudos")
    
    # Relacionamentos com anexos e observações
    attachments = relationship("LaudoAttachment", back_populates="laudo", cascade="all, delete-orphan")
    laudo_observations = relationship("LaudoObservation", back_populates="laudo", cascade="all, delete-orphan")
    
    def __repr__(self):
        return f"<Laudo(id={self.id}, protocolo='{self.protocolo}', status='{self.status}')>"
