"""Modelo ORM — Asignación de Consultorios Diaria para Doctores."""
from sqlalchemy import Column, Integer, String, Date, ForeignKey
from sqlalchemy.orm import relationship
from ..database import Base

class DoctorAssignment(Base):
    __tablename__ = "doctor_assignments"

    id = Column(Integer, primary_key=True, index=True)
    medico_id = Column(Integer, ForeignKey("doctors.id"), nullable=False)
    fecha = Column(Date, nullable=False)
    consultorio_numero = Column(String(50), nullable=False)

    doctor = relationship("Doctor", backref="assignments")

    def __repr__(self):
        return f"<DoctorAssignment Medico:{self.medico_id} Fecha:{self.fecha} Consultorio:{self.consultorio_numero}>"
