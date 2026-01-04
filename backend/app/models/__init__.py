"""
LAUDSIS - Models Package
Exporta todos os models do sistema
"""

# Base e Database
from app.db.database import Base, get_db, engine, SessionLocal

# Models
from app.models.clinic import Clinic
from app.models.user import User, UserType, PersonType
from app.models.species import Species
from app.models.breed import Breed
from app.models.tutor import Tutor
from app.models.tutor_observation import TutorObservation
from app.models.clinic_tutor import ClinicTutor
from app.models.animal import Animal, Gender
from app.models.animal_log import AnimalLog
from app.models.animal_observation import AnimalObservation
from app.models.exam_type import ExamType
from app.models.laudo import Laudo, LaudoStatus, LaudoPrioridade
from app.models.laudo_attachment import LaudoAttachment, AttachmentType
from app.models.laudo_observation import LaudoObservation
from app.models.setting import Setting

# Exportar tudo
__all__ = [
    # Database
    "Base",
    "get_db",
    "engine",
    "SessionLocal",
    
    # Models
    "Clinic",
    "User",
    "UserType",
    "PersonType",
    "Species",
    "Breed",
    "Tutor",
    "TutorObservation",
    "ClinicTutor",
    "Animal",
    "Gender",
    "AnimalLog",
    "AnimalObservation",
    "ExamType",
    "Laudo",
    "LaudoStatus",
    "LaudoPrioridade",
    "LaudoAttachment",
    "AttachmentType",
    "LaudoObservation",
    "Setting",
]
