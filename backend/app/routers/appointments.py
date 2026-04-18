"""
Router de turnos: CRUD + filtros + portal del paciente.
"""
import logging
from datetime import date, datetime
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload
from typing import Optional

from ..database import get_db
from ..models.appointment import Appointment
from ..models.patient import Patient
from ..models.doctor import Doctor
from ..models.user import User
from ..schemas.appointment import AppointmentCreate, AppointmentUpdate, AppointmentResponse
from ..services.appointment_service import validate_appointment_slot
from ..middleware.auth import get_current_user, require_roles

router = APIRouter(prefix="/api/appointments", tags=["Turnos"])


# IMPORTANTE: rutas fijas antes que las paramétricas para evitar colisiones

@router.get("/my", response_model=list[AppointmentResponse])
def get_my_appointments(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Obtener los turnos del paciente autenticado."""
    if not current_user.paciente_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Solo pacientes pueden usar este endpoint",
        )

    appointments = (
        db.query(Appointment)
        .options(joinedload(Appointment.patient), joinedload(Appointment.doctor))
        .filter(Appointment.paciente_id == current_user.paciente_id)
        .order_by(Appointment.fecha.desc(), Appointment.hora.desc())
        .all()
    )
    return appointments


@router.get("/stats")
def get_stats(
    current_user: User = Depends(require_roles("admin", "recepcionista", "medico")),
    db: Session = Depends(get_db),
):
    """Estadísticas para el dashboard."""
    today = date.today()
    total_patients = db.query(Patient).count()
    total_doctors = db.query(Doctor).count()
    appointments_today = (
        db.query(Appointment)
        .filter(Appointment.fecha == today)
        .count()
    )
    pending = (
        db.query(Appointment)
        .filter(Appointment.estado == "pendiente")
        .count()
    )
    confirmed = (
        db.query(Appointment)
        .filter(Appointment.estado == "confirmado")
        .count()
    )

    return {
        "total_pacientes": total_patients,
        "total_medicos": total_doctors,
        "turnos_hoy": appointments_today,
        "turnos_pendientes": pending,
        "turnos_confirmados": confirmed,
    }


@router.get("", response_model=list[AppointmentResponse])
def list_appointments(
    fecha_desde: Optional[date] = Query(None),
    fecha_hasta: Optional[date] = Query(None),
    medico_id: Optional[int] = Query(None),
    estado: Optional[str] = Query(None),
    skip: int = 0,
    limit: int = 100,
    current_user: User = Depends(require_roles("admin", "recepcionista", "medico")),
    db: Session = Depends(get_db),
):
    """Listar turnos con filtros opcionales."""
    query = (
        db.query(Appointment)
        .options(joinedload(Appointment.patient), joinedload(Appointment.doctor))
    )

    if fecha_desde:
        query = query.filter(Appointment.fecha >= fecha_desde)
    if fecha_hasta:
        query = query.filter(Appointment.fecha <= fecha_hasta)
    if medico_id:
        query = query.filter(Appointment.medico_id == medico_id)
    if estado:
        query = query.filter(Appointment.estado == estado)

    query = query.order_by(Appointment.fecha.asc(), Appointment.hora.asc())
    return query.offset(skip).limit(limit).all()


@router.post("", response_model=AppointmentResponse, status_code=status.HTTP_201_CREATED)
def create_appointment(
    data: AppointmentCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Crear un nuevo turno."""
    # Pacientes solo pueden crear turnos para sí mismos
    if current_user.rol == "paciente":
        if current_user.paciente_id != data.paciente_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Solo puede crear turnos para usted mismo",
            )

    # Validar que existan paciente y médico
    patient = db.query(Patient).filter(Patient.id == data.paciente_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Paciente no encontrado")

    doctor = db.query(Doctor).filter(Doctor.id == data.medico_id).first()
    if not doctor:
        raise HTTPException(status_code=404, detail="Médico no encontrado")

    # Validar slot disponible
    error = validate_appointment_slot(db, data.medico_id, data.fecha, data.hora)
    if error:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=error)

    appointment = Appointment(**data.dict())
    # Si es paciente, el turno requiere revisión administrativa inicial
    if current_user.rol == "paciente":
        appointment.estado = "revision"
        
    db.add(appointment)
    db.commit()
    db.refresh(appointment)

    # Recargar con relaciones
    return (
        db.query(Appointment)
        .options(joinedload(Appointment.patient), joinedload(Appointment.doctor))
        .filter(Appointment.id == appointment.id)
        .first()
    )


    return (
        db.query(Appointment)
        .options(joinedload(Appointment.patient), joinedload(Appointment.doctor))
        .filter(Appointment.id == appointment.id)
        .first()
    )


@router.post("/actions/{appointment_id}/cancel", response_model=AppointmentResponse)
def cancel_appointment(
    appointment_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Cancelar un turno. Pacientes solo pueden cancelar los suyos."""
    appointment = db.query(Appointment).filter(Appointment.id == appointment_id).first()
    if not appointment:
        raise HTTPException(status_code=404, detail="Turno no encontrado")

    # Recepcionistas y administradores cancelan turnos
    # Pacientes solo cancelan sus propios turnos
    if current_user.rol == "recepcionista" or current_user.rol == "admin":
        pass
    elif current_user.rol == "paciente" and current_user.paciente_id != appointment.paciente_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Acceso denegado")

    if appointment.estado == "cancelado":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El turno ya está cancelado",
        )

    if appointment.estado == "completado":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No se puede cancelar un turno completado",
        )

    appointment.estado = "cancelado"
    appointment.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(appointment)

    return (
        db.query(Appointment)
        .options(joinedload(Appointment.patient), joinedload(Appointment.doctor))
        .filter(Appointment.id == appointment.id)
        .first()
    )


@router.post("/actions/{appointment_id}/confirm", response_model=AppointmentResponse)
def confirm_appointment(
    appointment_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Confirmar un turno. Pacientes solo < 24hs. Admin/Recepción siempre."""
    appointment = db.query(Appointment).filter(Appointment.id == appointment_id).first()
    if not appointment:
        raise HTTPException(status_code=404, detail="Turno no encontrado")

    if appointment.estado != "pendiente":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"No se puede confirmar un turno en estado {appointment.estado}. Debe estar aprobado (pendiente) primero.",
        )

    # Lógica de validación por Rol
    if current_user.rol == "paciente":
        # Verificar que sea su turno
        if current_user.paciente_id != appointment.paciente_id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Acceso denegado")

        # Verificar restricción 24hs
        apt_datetime = datetime.combine(appointment.fecha, appointment.hora)
        now = datetime.now()
        diff = apt_datetime - now

        if diff.total_seconds() > 24 * 3600:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Solo puede confirmar su turno faltando menos de 24 horas",
            )

        if diff.total_seconds() < 0:
             raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="El turno ya ha pasado",
            )

    # Admin y Recepcionista pueden confirmar siempre que sea 'pendiente'
    elif current_user.rol not in ["admin", "recepcionista"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="No tiene permisos para confirmar turnos")

    appointment.estado = "confirmado"
    appointment.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(appointment)

    return (
        db.query(Appointment)
        .options(joinedload(Appointment.patient), joinedload(Appointment.doctor))
        .filter(Appointment.id == appointment.id)
        .first()
    )


@router.get("/{appointment_id}", response_model=AppointmentResponse)
def get_appointment(
    appointment_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Obtener detalle de un turno."""
    appointment = (
        db.query(Appointment)
        .options(joinedload(Appointment.patient), joinedload(Appointment.doctor))
        .filter(Appointment.id == appointment_id)
        .first()
    )
    if not appointment:
        raise HTTPException(status_code=404, detail="Turno no encontrado")

    # Pacientes solo ven sus propios turnos
    if current_user.rol == "paciente" and current_user.paciente_id != appointment.paciente_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Acceso denegado")

    return appointment


@router.put("/{appointment_id}", response_model=AppointmentResponse)
def update_appointment(
    appointment_id: int,
    data: AppointmentUpdate,
    current_user: User = Depends(require_roles("admin", "recepcionista", "medico")),
    db: Session = Depends(get_db),
):
    """Modificar un turno (admin/recepcionista)."""
    appointment = db.query(Appointment).filter(Appointment.id == appointment_id).first()
    if not appointment:
        raise HTTPException(status_code=404, detail="Turno no encontrado")

    # Si cambia fecha/hora, validar nuevo slot
    new_fecha = data.fecha or appointment.fecha
    new_hora = data.hora or appointment.hora
    if data.fecha or data.hora:
        error = validate_appointment_slot(
            db, appointment.medico_id, new_fecha, new_hora, exclude_id=appointment_id
        )
        if error:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=error)

    update_data = data.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(appointment, key, value)
    appointment.updated_at = datetime.utcnow()

    db.commit()
    db.refresh(appointment)

    return (
        db.query(Appointment)
        .options(joinedload(Appointment.patient), joinedload(Appointment.doctor))
        .filter(Appointment.id == appointment.id)
        .first()
    )


@router.post("/actions/{appointment_id}/approve", response_model=AppointmentResponse)
def approve_appointment(
    appointment_id: int,
    current_user: User = Depends(require_roles("admin", "recepcionista")),
    db: Session = Depends(get_db),
):
    """Aprobar un turno en revisión para que pase a estado pendiente."""
    appointment = db.query(Appointment).filter(Appointment.id == appointment_id).first()
    if not appointment:
        raise HTTPException(status_code=404, detail="Turno no encontrado")

    if appointment.estado != "revision":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Solo se pueden aprobar turnos en estado 'revision'. Estado actual: {appointment.estado}",
        )

    appointment.estado = "pendiente"
    appointment.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(appointment)

    return (
        db.query(Appointment)
        .options(joinedload(Appointment.patient), joinedload(Appointment.doctor))
        .filter(Appointment.id == appointment.id)
        .first()
    )
