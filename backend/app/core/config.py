"""
LAUDSIS - Application Configuration
Loads settings from environment variables
"""

from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Optional


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""
    
    # ========================================
    # Application
    # ========================================
    APP_NAME: str = "Laudsis"
    APP_ENV: str = "production"
    DEBUG: bool = False
    SECRET_KEY: str = ""
    
    # ========================================
    # Database
    # ========================================
    DATABASE_URL: str = "postgresql://user:password@localhost:5432/laudos"
    
    # ========================================
    # Redis
    # ========================================
    REDIS_URL: str = "redis://localhost:6379/0"
    
    # ========================================
    # JWT Authentication
    # ========================================
    JWT_SECRET_KEY: str = ""
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    JWT_REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    
    # ========================================
    # Session
    # ========================================
    SESSION_TIMEOUT_MINUTES: int = 60
    SESSION_WARNING_BEFORE_MINUTES: int = 5
    
    # ========================================
    # Storage
    # ========================================
    STORAGE_DRIVER: str = "local"
    STORAGE_LOCAL_PATH: str = "./uploads"
    
    # MinIO
    MINIO_ENDPOINT: Optional[str] = None
    MINIO_ACCESS_KEY: Optional[str] = None
    MINIO_SECRET_KEY: Optional[str] = None
    MINIO_BUCKET: str = "laudos"
    MINIO_USE_SSL: bool = True
    
    # Google Drive
    GOOGLE_CLIENT_ID: Optional[str] = None
    GOOGLE_CLIENT_SECRET: Optional[str] = None
    GOOGLE_REFRESH_TOKEN: Optional[str] = None
    GOOGLE_FOLDER_ID: Optional[str] = None
    
    # ========================================
    # reCAPTCHA
    # ========================================
    RECAPTCHA_ENABLED: bool = False
    RECAPTCHA_SITE_KEY: Optional[str] = None
    RECAPTCHA_SECRET_KEY: Optional[str] = None
    
    # ========================================
    # Email (SMTP)
    # ========================================
    MAIL_DRIVER: str = "smtp"
    MAIL_HOST: str = "smtp.gmail.com"
    MAIL_PORT: int = 587
    MAIL_USERNAME: Optional[str] = None
    MAIL_PASSWORD: Optional[str] = None
    MAIL_FROM_ADDRESS: str = "noreply@example.com"
    MAIL_FROM_NAME: str = "Laudsis"
    
    # ========================================
    # Celery
    # ========================================
    CELERY_BROKER_URL: str = "redis://localhost:6379/1"
    CELERY_RESULT_BACKEND: str = "redis://localhost:6379/2"
    
    # ========================================
    # Timezone
    # ========================================
    TZ: str = "America/Sao_Paulo"
    
    # Configuração do Pydantic
    model_config = SettingsConfigDict(
        env_file=".env",
        case_sensitive=True,
        extra="ignore"  # Ignora variáveis extras no .env
    )


settings = Settings()

