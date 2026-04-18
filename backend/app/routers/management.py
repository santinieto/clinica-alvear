from typing import List
from datetime import datetime, date
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import or_, and_

from ..database import get_db
from ..models.user import User
from ..models.absence import Absence
from ..models.assignment import DoctorAssignment
from ..models.appointment import Appointment
from ..schemas.management import AbsenceCreate, AbsenceResponse, DoctorAssignmentCreate, DoctorAssignmentResponse
from ..middleware.auth import require_roles, get_current_user

router = APIRouter(prefix="/api", tags=["Management"])

# ========================
# ASIGNACIONES
# ========================

@router.get("/assignments", response_model=List[DoctorAssignmentResponse])
def get_assignments(
    medico_id: int = None,
    fecha: date = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "recepcionista", "medico"))
):
    query = db.query(DoctorAssignment)
    if medico_id:
        query = query.filter(DoctorAssignment.medico_id == medico_id)
    if fecha:
        query = query.filter(DoctorAssignment.fecha == fecha)
    return query.all()

@router.post("/assignments", response_model=DoctorAssignmentResponse, status_code=status.HTTP_201_CREATED)
def create_assignment(
    assignment: DoctorAssignmentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin"))
):
    # Verificar si ya existe asignacion ese dia para pisarla o prevenir
    existing = db.query(DoctorAssignment).filter(
        DoctorAssignment.medico_id == assignment.medico_id,
        DoctorAssignment.fecha == assignment.fecha
    ).first()
    
    if existing:
        existing.consultorio_numero = assignment.consultorio_numero
        db.commit()
        db.refresh(existing)
        return existing
        
    new_assignment = DoctorAssignment(**assignment.dict())
    db.add(new_assignment)
    db.commit()
    db.refresh(new_assignment)
    return new_assignment


# ========================
# AUSENCIAS
# ========================

@router.get("/absences", response_model=List[AbsenceResponse])
def get_absences(
    user_id: int = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "recepcionista", "medico"))
):
    query = db.query(Absence)
    if user_id:
        query = query.filter(Absence.user_id == user_id)
    return query.all()

@router.post("/absences", response_model=AbsenceResponse, status_code=status.HTTP_201_CREATED)
def create_absence(
    absence: AbsenceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "recepcionista"))
):
    if absence.fecha_inicio >= absence.fecha_fin:
        raise HTTPException(status_code=400, detail="fecha_inicio debe ser anterior a fecha_fin")

    new_absence = Absence(**absence.dict())
    db.add(new_absence)
    db.commit()
    db.refresh(new_absence)

    # Cancelacion automatica de turnos si es un medico
    absent_user = db.query(User).filter(User.id == new_absence.user_id).first()
    if absent_user and absent_user.rol == "medico" and absent_user.medico_id:
        # Cancelar turnos que colisionan con esta faja horaria
        # Nota: Appointment de momento guarda fecha y hora por separado.
        # Necesitamos buscar los turnos de este medico entre esa fecha/hora.
        # Para simplificar la base de datos SQL que tiene Date y Time, filtramos y evaluamos
        start_date = new_absence.fecha_inicio.date()
        end_date = new_absence.fecha_fin.date()
        
        overlapping_apps = db.query(Appointment).filter(
            Appointment.medico_id == absent_user.medico_id,
            Appointment.fecha >= start_date,
            Appointment.fecha <= end_date,
            Appointment.estado.in_(["pendiente", "confirmado", "en_espera"])
        ).all()

        for app in overlapping_apps:
            app_dt_start = datetime.combine(app.fecha, app.hora)
            # Asumimos que los turnos duran estandar 30 mins para validar choque severo,
            # pero por proteccion clinica, si el turno empata dentro del bloque de ausencia => cancel.
            if new_absence.fecha_inicio <= app_dt_start <= new_absence.fecha_fin:
                app.estado = "cancelado"
        
        db.commit()

    return new_absence
