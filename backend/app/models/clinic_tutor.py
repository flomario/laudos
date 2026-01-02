"""
LAUDSIS - Clinic Tutor Model
Tabela: clinic_tutor (Compartilhamento de Tutores entre Clínicas)
"""

from sqlalchemy import Column, BigInteger, ForeignKey, DateTime, UniqueConstraint
from sqlalchemy.orm import relationship
from datetime import datetime
from app.db.database import Base


class ClinicTutor(Base):
    """
    Tabela pivot para compartilhamento de tutores entre clínicas.
    
    Quando uma clínica "puxa" um tutor de outra clínica,
    um registro é criado aqui para vincular o tutor à nova clínica.
    """
    __tablename__ = "clinic_tutor"
    
    id = Column(BigInteger, primary_key=True, autoincrement=True)
    
    clinic_id = Column(
        BigInteger, 
        ForeignKey("clinics.id", ondelete="CASCADE"), 
        nullable=False,
        index=True
    )
    tutor_id = Column(
        BigInteger, 
        ForeignKey("tutors.id", ondelete="CASCADE"), 
        nullable=False,
        index=True
    )
    
    # Quem compartilhou e quando
    shared_by = Column(BigInteger, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    shared_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    
    # Relacionamentos
    clinic = relationship("Clinic", backref="shared_tutors")
    tutor = relationship("Tutor", backref="shared_with_clinics")
    shared_by_user = relationship("User")
    
    # Constraint: um tutor só pode estar vinculado uma vez a cada clínica
    __table_args__ = (
        UniqueConstraint("clinic_id", "tutor_id", name="uq_clinic_tutor"),
    )
    
    def __repr__(self):
        return f"<ClinicTutor(clinic_id={self.clinic_id}, tutor_id={self.tutor_id})>"
