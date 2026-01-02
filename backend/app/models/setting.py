"""
LAUDSIS - Settings Model
Tabela: settings (Configurações do Sistema)
"""

from sqlalchemy import Column, String, Text, Boolean, UniqueConstraint
from app.models.base import BaseModel


class Setting(BaseModel):
    """
    Configurações do sistema armazenadas em formato key-value.
    
    Grupos de configuração:
    - storage: Configurações de armazenamento (local, MinIO, Google Drive)
    - recaptcha: Configurações do reCAPTCHA
    - system: Configurações gerais do sistema
    """
    __tablename__ = "settings"
    
    # Identificação
    group = Column(String(50), nullable=False, index=True)  # Ex: storage, recaptcha, system
    key = Column(String(100), nullable=False)
    
    # Valor
    value = Column(Text, nullable=True)
    type = Column(String(20), default="string")  # string, boolean, integer, json
    
    # Metadados
    label = Column(String(255), nullable=True)       # Rótulo amigável
    description = Column(Text, nullable=True)        # Descrição
    is_secret = Column(Boolean, default=False)       # Se é um valor sensível (senhas, etc)
    
    # Constraint: chave única por grupo
    __table_args__ = (
        UniqueConstraint("group", "key", name="uq_setting_group_key"),
    )
    
    def __repr__(self):
        return f"<Setting(group='{self.group}', key='{self.key}')>"
    
    def get_value(self):
        """Retorna o valor convertido para o tipo correto."""
        if self.value is None:
            return None
        
        if self.type == "boolean":
            return self.value.lower() in ("true", "1", "yes")
        elif self.type == "integer":
            return int(self.value)
        elif self.type == "json":
            import json
            return json.loads(self.value)
        else:
            return self.value
