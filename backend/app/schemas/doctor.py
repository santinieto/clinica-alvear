"""Schemas Pydantic — Médicos y Disponibilidad."""
from pydantic import BaseModel
from datetime import time, datetime
from typing import Optional, List


# ---------- Disponibilidad ----------

class AvailabilityBase(BaseModel):
    dia_semana: int  # 0=Lunes ... 6=Domingo
    hora_inicio: time
    hora_fin: time
    duracion_turno_min: int = 30
    activo: bool = True


class AvailabilityCreate(AvailabilityBase):
    pass


class AvailabilityResponse(AvailabilityBase):
    id: int
    doctor_id: int

    class Config:
        orm_mode = True


# ---------- Médico ----------

class DoctorBase(BaseModel):
    nombre_completo: str
    matricula: str
    especialidad: str
    telefono: Optional[str] = None
    email: Optional[str] = None


class DoctorCreate(DoctorBase):
    pass


class DoctorUpdate(BaseModel):
    nombre_completo: Optional[str] = None
    matricula: Optional[str] = None
    especialidad: Optional[str] = None
    telefono: Optional[str] = None
    email: Optional[str] = None


class DoctorResponse(DoctorBase):
    id: int
    created_at: datetime
    availabilities: List[AvailabilityResponse] = []

    class Config:
        orm_mode = True
