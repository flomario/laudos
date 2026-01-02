"""
LAUDSIS - Laudo Schemas
Schemas Pydantic para laudos
"""

from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime


class LaudoBase(BaseModel):
    """Base para schemas de laudo."""
    titulo: str = Field(..., min_length=1, max_length=255)
    descricao: Optional[str] = None
    resultado: Optional[str] = None
    observacoes: Optional[str] = None
    status: str = "pendente"
    prioridade: str = "media"
    tipo_exame: Optional[str] = None
    exam_type_id: Optional[int] = None
    animal_id: Optional[int] = None
    tutor_id: Optional[int] = None
    user_id: Optional[int] = None  # Responsável
    requested_by: Optional[int] = None  # Requisitante
    # Campos desnormalizados (legado)
    paciente_nome: Optional[str] = None
    paciente_especie: Optional[str] = None
    paciente_raca: Optional[str] = None
    tutor_nome: Optional[str] = None
    tutor_telefone: Optional[str] = None


class LaudoCreate(LaudoBase):
    """Schema para criação de laudo."""
    pass


class LaudoUpdate(BaseModel):
    """Schema para atualização de laudo."""
    titulo: Optional[str] = Field(None, min_length=1, max_length=255)
    descricao: Optional[str] = None
    resultado: Optional[str] = None
    observacoes: Optional[str] = None
    status: Optional[str] = None
    prioridade: Optional[str] = None
    tipo_exame: Optional[str] = None
    exam_type_id: Optional[int] = None
    animal_id: Optional[int] = None
    tutor_id: Optional[int] = None
    user_id: Optional[int] = None
    requested_by: Optional[int] = None
    paciente_nome: Optional[str] = None
    paciente_especie: Optional[str] = None
    paciente_raca: Optional[str] = None
    tutor_nome: Optional[str] = None
    tutor_telefone: Optional[str] = None


class LaudoResponse(BaseModel):
    """Schema de resposta com dados do laudo."""
    id: int
    titulo: str
    protocolo: Optional[str] = None
    descricao: Optional[str] = None
    resultado: Optional[str] = None
    observacoes: Optional[str] = None
    status: str
    prioridade: str
    tipo_exame: Optional[str] = None
    exam_type_id: Optional[int] = None
    clinic_id: Optional[int] = None
    user_id: Optional[int] = None
    created_by: Optional[int] = None
    requested_by: Optional[int] = None
    animal_id: Optional[int] = None
    tutor_id: Optional[int] = None
    paciente_nome: Optional[str] = None
    paciente_especie: Optional[str] = None
    paciente_raca: Optional[str] = None
    tutor_nome: Optional[str] = None
    tutor_telefone: Optional[str] = None
    concluded_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


class LaudoList(BaseModel):
    """Schema para listagem paginada de laudos."""
    items: list[LaudoResponse]
    total: int
    page: int
    per_page: int
    pages: int


class LaudoStatusUpdate(BaseModel):
    """Schema para atualização de status (Kanban)."""
    status: str


class LaudoKanbanColumn(BaseModel):
    """Schema para coluna do Kanban."""
    status: str
    label: str
    count: int
    items: list[LaudoResponse]
