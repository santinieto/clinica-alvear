from pydantic import BaseModel
from datetime import date, datetime
from typing import Optional

class AbsenceBase(BaseModel):
    user_id: int
    fecha_inicio: datetime
    fecha_fin: datetime
    motivo: Optional[str] = None

class AbsenceCreate(AbsenceBase):
    pass

class AbsenceResponse(AbsenceBase):
    id: int

    class Config:
        orm_mode = True

class DoctorAssignmentBase(BaseModel):
    medico_id: int
    fecha: date
    consultorio_numero: str

class DoctorAssignmentCreate(DoctorAssignmentBase):
    pass

class DoctorAssignmentResponse(DoctorAssignmentBase):
    id: int

    class Config:
        orm_mode = True
