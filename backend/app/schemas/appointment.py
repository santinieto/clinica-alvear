"""Schemas Pydantic — Turnos."""
from pydantic import BaseModel
from datetime import date, time, datetime
from typing import Optional, List


class AppointmentCreate(BaseModel):
    paciente_id: int
    medico_id: int
    fecha: date
    hora: time
    motivo: Optional[str] = None
    observaciones: Optional[str] = None


class AppointmentUpdate(BaseModel):
    fecha: Optional[date] = None
    hora: Optional[time] = None
    estado: Optional[str] = None
    motivo: Optional[str] = None
    observaciones: Optional[str] = None


class PatientBrief(BaseModel):
    """Resumen de paciente anidado en respuesta de turno."""
    id: int
    nombre_completo: str
    dni: str

    class Config:
        orm_mode = True


class DoctorBrief(BaseModel):
    """Resumen de médico anidado en respuesta de turno."""
    id: int
    nombre_completo: str
    especialidad: str

    class Config:
        orm_mode = True


class AppointmentResponse(BaseModel):
    id: int
    paciente_id: int
    medico_id: int
    fecha: date
    hora: time
    estado: str
    motivo: Optional[str] = None
    observaciones: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    patient: Optional[PatientBrief] = None
    doctor: Optional[DoctorBrief] = None

    class Config:
        orm_mode = True


class TimeSlot(BaseModel):
    """Horario disponible para un turno."""
    hora: time
    disponible: bool = True
