"""Modelo ORM — Pacientes."""
from datetime import datetime
from sqlalchemy import Column, Integer, String, Date, DateTime, Text
from sqlalchemy.orm import relationship
from ..database import Base


class Patient(Base):
    __tablename__ = "patients"

    id = Column(Integer, primary_key=True, index=True)
    nombre_completo = Column(String(200), nullable=False)
    dni = Column(String(20), unique=True, nullable=False, index=True)
    fecha_nacimiento = Column(Date, nullable=True)
    genero = Column(String(20), nullable=True)
    telefono = Column(String(30), nullable=True)
    email = Column(String(100), nullable=True)
    direccion = Column(Text, nullable=True)
    obra_social = Column(String(100), nullable=True)
    numero_afiliado = Column(String(50), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relaciones
    appointments = relationship("Appointment", back_populates="patient")
    clinical_records = relationship(
        "ClinicalRecord", back_populates="patient", cascade="all, delete-orphan"
    )
    user = relationship("User", back_populates="patient", uselist=False)

    def __repr__(self):
        return f"<Patient {self.nombre_completo} (DNI: {self.dni})>"
