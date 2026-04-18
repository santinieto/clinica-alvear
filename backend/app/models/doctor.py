"""Modelo ORM — Médicos."""
from datetime import datetime
from sqlalchemy import Column, Integer, String, DateTime
from sqlalchemy.orm import relationship
from ..database import Base


class Doctor(Base):
    __tablename__ = "doctors"

    id = Column(Integer, primary_key=True, index=True)
    nombre_completo = Column(String(200), nullable=False)
    matricula = Column(String(50), unique=True, nullable=False, index=True)
    especialidad = Column(String(100), nullable=False)
    telefono = Column(String(30), nullable=True)
    email = Column(String(100), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relaciones
    availabilities = relationship(
        "Availability", back_populates="doctor", cascade="all, delete-orphan"
    )
    appointments = relationship("Appointment", back_populates="doctor")
    user = relationship("User", back_populates="doctor", uselist=False)

    def __repr__(self):
        return f"<Doctor {self.nombre_completo} ({self.especialidad})>"
