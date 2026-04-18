"""
Configuración central de la aplicación.
Variables de entorno y constantes del sistema.
"""
import os
from pathlib import Path

# Directorio raíz del backend
BASE_DIR = Path(__file__).resolve().parent.parent


class Settings:
    """Configuración del servidor y la base de datos."""
    PROJECT_NAME: str = "Centro Oftalmológico Alvear - API"
    VERSION: str = "1.0.0"
    DESCRIPTION: str = "Sistema de gestión de turnos y recepción médica"

    # Base de datos — SQLite para desarrollo, migrable a PostgreSQL
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        f"sqlite:///{BASE_DIR / 'alvear.db'}"
    )

    # JWT
    SECRET_KEY: str = os.getenv(
        "SECRET_KEY",
        "alvear-secret-key-cambiar-en-produccion-2026"
    )
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480  # 8 horas


settings = Settings()
