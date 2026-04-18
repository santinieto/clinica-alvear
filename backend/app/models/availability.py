"""Modelo ORM — Disponibilidad horaria de médicos."""
from sqlalchemy import Column, Integer, Boolean, Time, ForeignKey
from sqlalchemy.orm import relationship
from ..database import Base


class Availability(Base):
    __tablename__ = "availabilities"

    id = Column(Integer, primary_key=True, index=True)
    doctor_id = Column(Integer, ForeignKey("doctors.id"), nullable=False)
    dia_semana = Column(Integer, nullable=False)  # 0=Lunes ... 6=Domingo
    hora_inicio = Column(Time, nullable=False)
    hora_fin = Column(Time, nullable=False)
    duracion_turno_min = Column(Integer, default=30)
    activo = Column(Boolean, default=True)

    # Relación
    doctor = relationship("Doctor", back_populates="availabilities")

    def __repr__(self):
        dias = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]
        dia = dias[self.dia_semana] if 0 <= self.dia_semana <= 6 else "?"
        return f"<Availability {dia} {self.hora_inicio}-{self.hora_fin}>"
