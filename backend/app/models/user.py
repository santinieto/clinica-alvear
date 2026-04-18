"""Modelo ORM — Usuarios del sistema."""
from datetime import datetime
from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from ..database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(100), unique=True, nullable=False, index=True)
    password_hash = Column(String(200), nullable=False)
    rol = Column(String(20), nullable=False)  # admin | recepcionista | paciente
    paciente_id = Column(Integer, ForeignKey("patients.id"), nullable=True)
    medico_id = Column(Integer, ForeignKey("doctors.id"), nullable=True)
    activo = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relaciones
    patient = relationship("Patient", back_populates="user")
    doctor = relationship("Doctor", back_populates="user")

    def __repr__(self):
        return f"<User {self.email} ({self.rol})>"
