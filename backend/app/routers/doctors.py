"""
Router de médicos: CRUD + gestión de disponibilidad horaria.
"""
from datetime import date
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from typing import Optional

from ..database import get_db
from ..models.doctor import Doctor
from ..models.availability import Availability
from ..models.user import User
from ..schemas.doctor import (
    DoctorCreate, DoctorUpdate, DoctorResponse,
    AvailabilityCreate, AvailabilityResponse,
)
from ..schemas.appointment import TimeSlot
from ..services.appointment_service import get_available_slots
from ..middleware.auth import get_current_user, require_roles

router = APIRouter(prefix="/api/doctors", tags=["Médicos"])


@router.get("", response_model=list[DoctorResponse])
def list_doctors(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Listar todos los médicos con su disponibilidad."""
    return db.query(Doctor).order_by(Doctor.nombre_completo).all()


@router.post("", response_model=DoctorResponse, status_code=status.HTTP_201_CREATED)
def create_doctor(
    data: DoctorCreate,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    """Crear un nuevo médico (solo admin)."""
    existing = db.query(Doctor).filter(Doctor.matricula == data.matricula).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Ya existe un médico con matrícula {data.matricula}",
        )

    doctor = Doctor(**data.dict())
    db.add(doctor)
    db.commit()
    db.refresh(doctor)
    return doctor


@router.get("/{doctor_id}", response_model=DoctorResponse)
def get_doctor(
    doctor_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Obtener detalle de un médico."""
    doctor = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doctor:
        raise HTTPException(status_code=404, detail="Médico no encontrado")
    return doctor


@router.put("/{doctor_id}", response_model=DoctorResponse)
def update_doctor(
    doctor_id: int,
    data: DoctorUpdate,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    """Actualizar datos de un médico (solo admin)."""
    doctor = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doctor:
        raise HTTPException(status_code=404, detail="Médico no encontrado")

    if data.matricula and data.matricula != doctor.matricula:
        existing = db.query(Doctor).filter(Doctor.matricula == data.matricula).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Ya existe un médico con matrícula {data.matricula}",
            )

    update_data = data.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(doctor, key, value)

    db.commit()
    db.refresh(doctor)
    return doctor


@router.delete("/{doctor_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_doctor(
    doctor_id: int,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    """Eliminar un médico (solo admin)."""
    doctor = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doctor:
        raise HTTPException(status_code=404, detail="Médico no encontrado")

    db.delete(doctor)
    db.commit()


# ---------- Disponibilidad ----------

@router.get("/{doctor_id}/availability", response_model=list[AvailabilityResponse])
def get_availability(
    doctor_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Obtener la disponibilidad horaria de un médico."""
    doctor = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doctor:
        raise HTTPException(status_code=404, detail="Médico no encontrado")

    return (
        db.query(Availability)
        .filter(Availability.doctor_id == doctor_id)
        .order_by(Availability.dia_semana)
        .all()
    )


@router.put("/{doctor_id}/availability", response_model=list[AvailabilityResponse])
def set_availability(
    doctor_id: int,
    data: list[AvailabilityCreate],
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    """
    Configurar disponibilidad de un médico (solo admin).
    Reemplaza toda la disponibilidad existente.
    """
    doctor = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doctor:
        raise HTTPException(status_code=404, detail="Médico no encontrado")

    # Borrar disponibilidad existente
    db.query(Availability).filter(Availability.doctor_id == doctor_id).delete()

    # Crear nueva disponibilidad
    new_avails = []
    for item in data:
        avail = Availability(doctor_id=doctor_id, **item.dict())
        db.add(avail)
        new_avails.append(avail)

    db.commit()
    for a in new_avails:
        db.refresh(a)

    return new_avails


# ---------- Slots disponibles ----------

@router.get("/{doctor_id}/available-slots", response_model=list[TimeSlot])
def get_doctor_available_slots(
    doctor_id: int,
    fecha: date = Query(..., description="Fecha para consultar slots (YYYY-MM-DD)"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Obtener horarios libres de un médico para una fecha específica."""
    doctor = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doctor:
        raise HTTPException(status_code=404, detail="Médico no encontrado")

    slots = get_available_slots(db, doctor_id, fecha)
    return [TimeSlot(hora=s) for s in slots]
