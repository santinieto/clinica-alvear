"""
Registro de todos los modelos ORM.
Importar este módulo asegura que Base.metadata conozca todas las tablas.
"""
from .patient import Patient
from .doctor import Doctor
from .availability import Availability
from .appointment import Appointment
from .user import User
from .clinical_record import ClinicalRecord
from .absence import Absence
from .assignment import DoctorAssignment

__all__ = [
    "Patient",
    "Doctor",
    "Availability",
    "Appointment",
    "User",
    "ClinicalRecord",
]
