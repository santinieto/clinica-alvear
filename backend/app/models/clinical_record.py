"""Modelo ORM — Historia clínica (registros clínicos)."""
from datetime import datetime
from sqlalchemy import Column, Integer, String, Date, DateTime, Text, ForeignKey
from sqlalchemy.orm import relationship
from ..database import Base


class ClinicalRecord(Base):
    __tablename__ = "clinical_records"

    id = Column(Integer, primary_key=True, index=True)
    paciente_id = Column(Integer, ForeignKey("patients.id"), nullable=False)
    medico_id = Column(Integer, ForeignKey("doctors.id"), nullable=True) # ID del médico que firma
    fecha = Column(Date, nullable=False)
    diagnostico = Column(String(300), nullable=True)
    pedidos_medicos = Column(Text, nullable=True)
    observaciones = Column(Text, nullable=True)
    archivo_url = Column(String(500), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relación
    patient = relationship("Patient", back_populates="clinical_records")
    doctor = relationship("Doctor")

    def __repr__(self):
        return f"<ClinicalRecord {self.fecha} — {self.diagnostico}>"
