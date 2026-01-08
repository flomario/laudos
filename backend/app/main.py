"""
LAUDSIS - Sistema de Laudos Veterinários
FastAPI Application Entry Point
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pathlib import Path

from app.core.config import settings

# Importar rotas
from app.api.routes import (
    auth, users, clinics, species, tutors, 
    animals, laudos, exam_types, attachments, search
)
from app.api.routes import settings as settings_routes

app = FastAPI(
    title=settings.APP_NAME,
    description="API para o Sistema de Laudos Veterinários",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# ========================================
# CORS Middleware
# ========================================
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure properly in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ========================================
# Static Files (uploads)
# ========================================
uploads_path = Path(settings.STORAGE_LOCAL_PATH)
uploads_path.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(uploads_path)), name="uploads")


# ========================================
# Health Check Endpoint
# ========================================
@app.get("/health")
@app.get("/api/health")
async def health_check():
    """Health check endpoint for load balancers and monitoring."""
    return {"status": "healthy", "app": settings.APP_NAME}


# ========================================
# Root Redirect
# ========================================
@app.get("/")
async def root():
    """Redirect to API docs."""
    return {"message": "Bem-vindo à API do Laudsis", "docs": "/docs"}


# ========================================
# Include API Routers
# ========================================
app.include_router(auth.router, prefix="/api")
app.include_router(users.router, prefix="/api")
app.include_router(clinics.router, prefix="/api")
app.include_router(species.router, prefix="/api")
app.include_router(tutors.router, prefix="/api")
app.include_router(animals.router, prefix="/api")
app.include_router(laudos.router, prefix="/api")
app.include_router(exam_types.router, prefix="/api")
app.include_router(attachments.router, prefix="/api")
app.include_router(settings_routes.router, prefix="/api")
app.include_router(search.router, prefix="/api")




