"""
Servicio de turnos: lógica de negocio para slots disponibles y validaciones.
"""
from datetime import date, time, datetime, timedelta
from typing import Optional, List
from sqlalchemy.orm import Session

from ..models.appointment import Appointment
from ..models.availability import Availability
from ..models.user import User
from ..models.absence import Absence


def get_available_slots(db: Session, doctor_id: int, fecha: date) -> List[time]:
    """
    Calcula los horarios disponibles de un médico en una fecha específica.
    1. Obtiene la disponibilidad configurada para ese día de la semana.
    2. Genera todos los slots posibles según hora inicio/fin y duración.
    3. Descarta los que ya tienen turno pendiente o confirmado.
    """
    day_of_week = fecha.weekday()  # 0=Lunes

    # Buscar disponibilidad activa para este día
    availability = (
        db.query(Availability)
        .filter(
            Availability.doctor_id == doctor_id,
            Availability.dia_semana == day_of_week,
            Availability.activo == True,
        )
        .first()
    )

    if not availability:
        return []

    # Generar todos los slots posibles
    slots: List[time] = []
    current = datetime.combine(fecha, availability.hora_inicio)
    end = datetime.combine(fecha, availability.hora_fin)
    delta = timedelta(minutes=availability.duracion_turno_min)

    while current + delta <= end:
        slots.append(current.time())
        current += delta

    # Obtener turnos existentes (no cancelados) para esta fecha y médico
    existing = (
        db.query(Appointment)
        .filter(
            Appointment.medico_id == doctor_id,
            Appointment.fecha == fecha,
            Appointment.estado.in_(["pendiente", "confirmado"]),
        )
        .all()
    )
    taken_times = {a.hora for a in existing}

    # Retornar solo los que están libres
    return [s for s in slots if s not in taken_times]


def validate_appointment_slot(
    db: Session, doctor_id: int, fecha: date, hora: time, exclude_id: Optional[int] = None
) -> Optional[str]:
    """
    Valida que el slot sea válido y esté disponible.
    Retorna None si OK, o un mensaje de error.
    """
    # Verificar que la fecha no sea pasada
    if fecha < date.today():
        return "No se pueden crear turnos en fechas pasadas"

    # Verificar disponibilidad del médico para ese día
    day_of_week = fecha.weekday()
    availability = (
        db.query(Availability)
        .filter(
            Availability.doctor_id == doctor_id,
            Availability.dia_semana == day_of_week,
            Availability.activo == True,
        )
        .first()
    )

    if not availability:
        return "El médico no tiene disponibilidad para este día"

    # Verificar que la hora esté dentro del rango
    if hora < availability.hora_inicio or hora >= availability.hora_fin:
        return "El horario está fuera del rango de atención del médico"

    # Verificar que no haya conflicto con otro turno
    conflict_query = db.query(Appointment).filter(
        Appointment.medico_id == doctor_id,
        Appointment.fecha == fecha,
        Appointment.hora == hora,
        Appointment.estado.in_(["pendiente", "confirmado"]),
    )
    if exclude_id:
        conflict_query = conflict_query.filter(Appointment.id != exclude_id)

    if conflict_query.first():
        return "Ya existe un turno en este horario"

    # Verificar ausencias
    sys_user = db.query(User).filter(User.medico_id == doctor_id).first()
    if sys_user:
        app_dt = datetime.combine(fecha, hora)
        absence = db.query(Absence).filter(
            Absence.user_id == sys_user.id,
            Absence.fecha_inicio <= app_dt,
            Absence.fecha_fin >= app_dt
        ).first()
        if absence:
            return "El médico registró una ausencia para este horario"

    return None
