"""
LAUDSIS - Base Model
Modelo base com campos comuns a todas as tabelas
"""

from datetime import datetime
from sqlalchemy import Column, BigInteger, DateTime
from app.db.database import Base


class TimestampMixin:
    """Mixin para adicionar campos created_at e updated_at"""
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)


class BaseModel(Base, TimestampMixin):
    """
    Modelo base abstrato.
    Todas as tabelas herdam dele e ganham:
    - id (BigInteger, auto increment)
    - created_at (timestamp)
    - updated_at (timestamp)
    """
    __abstract__ = True
    
    id = Column(BigInteger, primary_key=True, autoincrement=True)
