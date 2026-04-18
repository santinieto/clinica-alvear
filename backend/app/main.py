"""
Punto de entrada de la aplicación FastAPI.
Configura CORS, registra routers y sirve el frontend como archivos estáticos.
"""
from pathlib import Path
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .database import engine, Base
from .models import *  # noqa: F401,F403 — Registrar todos los modelos con Base.metadata
from .routers import auth, patients, doctors, appointments, uploads, management

# Crear tablas (en desarrollo; en producción usar Alembic)
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description=settings.DESCRIPTION,
    docs_url="/docs",
    redoc_url="/redoc",
)

# CORS — permitir todo en desarrollo
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---- Routers API ----
app.include_router(auth.router)
app.include_router(patients.router)
app.include_router(doctors.router)
app.include_router(appointments.router)
app.include_router(uploads.router)
app.include_router(management.router)

# ---- Frontend estático ----
# Se sirve después de los routers API para que /api/* tenga prioridad
frontend_dir = Path(__file__).resolve().parent.parent.parent / "frontend"
if frontend_dir.exists():
    app.mount("/", StaticFiles(directory=str(frontend_dir), html=True), name="frontend")
    
upload_dir = Path(__file__).resolve().parent.parent.parent / "uploads"
if upload_dir.exists():
    app.mount("/uploads", StaticFiles(directory=str(upload_dir)), name="uploads")
