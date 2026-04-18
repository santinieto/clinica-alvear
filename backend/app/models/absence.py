"""Modelo ORM — Gestión de Ausencias y Licencias."""
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from ..database import Base

class Absence(Base):
    __tablename__ = "absences"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    fecha_inicio = Column(DateTime, nullable=False)
    fecha_fin = Column(DateTime, nullable=False)
    motivo = Column(String(200), nullable=True)

    user = relationship("User", backref="absences")

    def __repr__(self):
        return f"<Absence User:{self.user_id} {self.fecha_inicio} -> {self.fecha_fin}>"
