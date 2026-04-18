"""
Router de pacientes: CRUD + historia clínica.
"""
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from typing import Optional

from ..database import get_db
from ..models.patient import Patient
from ..models.clinical_record import ClinicalRecord
from ..models.appointment import Appointment
from ..models.user import User
from ..schemas.patient import (
    PatientCreate, PatientUpdate, PatientResponse,
    ClinicalRecordCreate, 
    ClinicalRecordResponse,
    ClinicalRecordUpdate,
)
from ..schemas.appointment import AppointmentResponse
from ..middleware.auth import get_current_user, require_roles

router = APIRouter(prefix="/api/patients", tags=["Pacientes"])


@router.get("", response_model=list[PatientResponse])
def list_patients(
    search: Optional[str] = Query(None, description="Buscar por nombre o DNI"),
    skip: int = 0,
    limit: int = 50,
    current_user: User = Depends(require_roles("admin", "recepcionista", "medico")),
    db: Session = Depends(get_db),
):
    """Listar pacientes con búsqueda opcional por nombre o DNI."""
    query = db.query(Patient)
    if search:
        search_term = f"%{search}%"
        query = query.filter(
            Patient.nombre_completo.ilike(search_term)
            | Patient.dni.ilike(search_term)
        )
    query = query.order_by(Patient.nombre_completo)
    return query.offset(skip).limit(limit).all()


@router.post("", response_model=PatientResponse, status_code=status.HTTP_201_CREATED)
def create_patient(
    data: PatientCreate,
    current_user: User = Depends(require_roles("admin", "recepcionista", "medico")),
    db: Session = Depends(get_db),
):
    """Crear un nuevo paciente."""
    # Verificar DNI único
    existing = db.query(Patient).filter(Patient.dni == data.dni).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Ya existe un paciente con DNI {data.dni}",
        )

    patient = Patient(**data.dict())
    db.add(patient)
    db.commit()
    db.refresh(patient)
    return patient


@router.get("/{patient_id}", response_model=PatientResponse)
def get_patient(
    patient_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Obtener detalle de un paciente."""
    # Pacientes solo pueden ver sus propios datos
    if current_user.rol == "paciente" and current_user.paciente_id != patient_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Acceso denegado")

    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Paciente no encontrado")
    return patient


@router.put("/{patient_id}", response_model=PatientResponse)
def update_patient(
    patient_id: int,
    data: PatientUpdate,
    current_user: User = Depends(require_roles("admin", "recepcionista", "medico")),
    db: Session = Depends(get_db),
):
    """Actualizar datos de un paciente."""
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Paciente no encontrado")

    # Verificar DNI único si se está cambiando
    if data.dni and data.dni != patient.dni:
        existing = db.query(Patient).filter(Patient.dni == data.dni).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Ya existe un paciente con DNI {data.dni}",
            )

    update_data = data.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(patient, key, value)

    db.commit()
    db.refresh(patient)
    return patient


# ---------- Historia Clínica ----------

@router.get("/{patient_id}/clinical-records", response_model=list[ClinicalRecordResponse])
def get_clinical_records(
    patient_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Obtener historia clínica de un paciente."""
    if current_user.rol == "paciente" and current_user.paciente_id != patient_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Acceso denegado")

    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Paciente no encontrado")

    return (
        db.query(ClinicalRecord)
        .filter(ClinicalRecord.paciente_id == patient_id)
        .order_by(ClinicalRecord.fecha.desc())
        .all()
    )


@router.post(
    "/{patient_id}/clinical-records",
    response_model=ClinicalRecordResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_clinical_record(
    patient_id: int,
    data: ClinicalRecordCreate,
    current_user: User = Depends(require_roles("admin", "recepcionista", "medico")),
    db: Session = Depends(get_db),
):
    """Agregar un registro a la historia clínica."""
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Paciente no encontrado")

    # Inject medico_id if current_user is medico
    if current_user.rol == "medico" and current_user.medico_id:
        data.medico_id = current_user.medico_id

    record = ClinicalRecord(paciente_id=patient_id, **data.dict())
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.put(
    "/{patient_id}/clinical-records/{record_id}",
    response_model=ClinicalRecordResponse,
)
def update_clinical_record(
    patient_id: int,
    record_id: int,
    data: ClinicalRecordUpdate,
    current_user: User = Depends(require_roles("admin", "recepcionista", "medico")),
    db: Session = Depends(get_db),
):
    """Actualizar un registro clínico. Médicos solo pueden editar los suyos."""
    record = db.query(ClinicalRecord).filter(
        ClinicalRecord.id == record_id,
        ClinicalRecord.paciente_id == patient_id
    ).first()

    if not record:
        raise HTTPException(status_code=404, detail="Registro clínico no encontrado")

    # Si es medico, checkear autoría
    if current_user.rol == "medico":
        if record.medico_id != current_user.medico_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Solo puede editar notas clínicas redactadas por usted mismo"
            )

    update_data = data.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(record, key, value)
    
    db.commit()
    db.refresh(record)
    return record


# ---------- Turnos del paciente ----------

@router.get("/{patient_id}/appointments", response_model=list[AppointmentResponse])
def get_patient_appointments(
    patient_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Obtener historial de turnos de un paciente."""
    if current_user.rol == "paciente" and current_user.paciente_id != patient_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Acceso denegado")

    return (
        db.query(Appointment)
        .filter(Appointment.paciente_id == patient_id)
        .order_by(Appointment.fecha.desc(), Appointment.hora.desc())
        .all()
    )
