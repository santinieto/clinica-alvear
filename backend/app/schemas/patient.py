"""Schemas Pydantic — Pacientes e Historia Clínica."""
from pydantic import BaseModel
from datetime import date, datetime
from typing import Optional, List


# ---------- Paciente ----------

class PatientBase(BaseModel):
    nombre_completo: str
    dni: str
    fecha_nacimiento: Optional[date] = None
    genero: Optional[str] = None
    telefono: Optional[str] = None
    email: Optional[str] = None
    direccion: Optional[str] = None
    obra_social: Optional[str] = None
    numero_afiliado: Optional[str] = None


class PatientCreate(PatientBase):
    pass


class PatientUpdate(BaseModel):
    nombre_completo: Optional[str] = None
    dni: Optional[str] = None
    fecha_nacimiento: Optional[date] = None
    genero: Optional[str] = None
    telefono: Optional[str] = None
    email: Optional[str] = None
    direccion: Optional[str] = None
    obra_social: Optional[str] = None
    numero_afiliado: Optional[str] = None


class ClinicalRecordUpdate(BaseModel):
    diagnostico: Optional[str] = None
    pedidos_medicos: Optional[str] = None
    observaciones: Optional[str] = None
    archivo_url: Optional[str] = None

class PatientResponse(PatientBase):
    id: int
    created_at: datetime

    class Config:
        orm_mode = True


# ---------- Historia Clínica ----------

class ClinicalRecordBase(BaseModel):
    fecha: date
    diagnostico: Optional[str] = None
    pedidos_medicos: Optional[str] = None
    observaciones: Optional[str] = None
    archivo_url: Optional[str] = None
    medico_id: Optional[int] = None


class ClinicalRecordCreate(ClinicalRecordBase):
    pass


class ClinicalRecordResponse(ClinicalRecordBase):
    id: int
    paciente_id: int
    created_at: datetime

    class Config:
        orm_mode = True
