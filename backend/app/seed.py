"""
Script de seed: crea datos de prueba para desarrollo.
Ejecutar: python -m app.seed  (desde el directorio backend/)
"""
from datetime import date, time, datetime, timedelta
from .database import engine, SessionLocal, Base
from .models import Patient, Doctor, Availability, Appointment, User, ClinicalRecord, Absence, DoctorAssignment
from .services.auth_service import hash_password


def seed():
    """Poblar la base de datos con datos de prueba."""
    # Crear tablas
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()

    try:
        # Verificar si ya hay datos
        if db.query(User).count() > 0:
            print("⚠️  La base de datos ya tiene datos. Abortando seed.")
            print("   Para re-crear, eliminá el archivo 'alvear.db' y ejecutá de nuevo.")
            return

        print("🌱 Sembrando datos de prueba...")

        # ========================================
        # MÉDICOS
        # ========================================
        doctors_data = [
            {
                "nombre_completo": "Dr. Carlos García",
                "matricula": "MN-45821",
                "especialidad": "Oftalmología General",
                "telefono": "11-4523-8901",
                "email": "garcia@clinicaalvear.com",
            },
            {
                "nombre_completo": "Dra. María López",
                "matricula": "MN-52190",
                "especialidad": "Retina y Vítreo",
                "telefono": "11-4523-8902",
                "email": "lopez@clinicaalvear.com",
            },
            {
                "nombre_completo": "Dr. Alejandro Martínez",
                "matricula": "MN-38745",
                "especialidad": "Glaucoma",
                "telefono": "11-4523-8903",
                "email": "martinez@clinicaalvear.com",
            },
        ]

        doctors = []
        for d in doctors_data:
            doctor = Doctor(**d)
            db.add(doctor)
            doctors.append(doctor)
        db.flush()

        print(f"   ✅ {len(doctors)} médicos creados")

        # ========================================
        # DISPONIBILIDAD (Lunes a Viernes)
        # ========================================
        for doctor in doctors:
            for dia in range(5):  # 0=Lunes a 4=Viernes
                avail = Availability(
                    doctor_id=doctor.id,
                    dia_semana=dia,
                    hora_inicio=time(8, 0),
                    hora_fin=time(16, 0),
                    duracion_turno_min=30,
                    activo=True,
                )
                db.add(avail)

        print("   ✅ Disponibilidad horaria configurada (L-V 08:00-16:00)")

        # ========================================
        # PACIENTES
        # ========================================
        patients_data = [
            {
                "nombre_completo": "Juan Pérez",
                "dni": "30456789",
                "fecha_nacimiento": date(1985, 3, 15),
                "genero": "Masculino",
                "telefono": "11-5555-1001",
                "email": "jperez@email.com",
                "direccion": "Av. Corrientes 1234, CABA",
                "obra_social": "OSDE",
                "numero_afiliado": "OSDE-301234",
            },
            {
                "nombre_completo": "María Gómez",
                "dni": "28123456",
                "fecha_nacimiento": date(1980, 7, 22),
                "genero": "Femenino",
                "telefono": "11-5555-1002",
                "email": "mgomez@email.com",
                "direccion": "Av. Santa Fe 5678, CABA",
                "obra_social": "Swiss Medical",
                "numero_afiliado": "SM-456789",
            },
            {
                "nombre_completo": "Roberto Fernández",
                "dni": "35789012",
                "fecha_nacimiento": date(1990, 1, 10),
                "genero": "Masculino",
                "telefono": "11-5555-1003",
                "email": "rfernandez@email.com",
                "direccion": "Calle Florida 910, CABA",
                "obra_social": "Galeno",
                "numero_afiliado": "GAL-112233",
            },
            {
                "nombre_completo": "Ana Rodríguez",
                "dni": "32654321",
                "fecha_nacimiento": date(1988, 11, 5),
                "genero": "Femenino",
                "telefono": "11-5555-1004",
                "email": "arodriguez@email.com",
                "direccion": "Av. Rivadavia 3456, CABA",
                "obra_social": "OSDE",
                "numero_afiliado": "OSDE-654321",
            },
            {
                "nombre_completo": "Carlos Méndez",
                "dni": "27890123",
                "fecha_nacimiento": date(1975, 5, 20),
                "genero": "Masculino",
                "telefono": "11-5555-1005",
                "email": "cmendez@email.com",
                "direccion": "Av. Belgrano 789, CABA",
                "obra_social": "Medifé",
                "numero_afiliado": "MED-334455",
            },
            {
                "nombre_completo": "Laura Sánchez",
                "dni": "33456789",
                "fecha_nacimiento": date(1992, 9, 14),
                "genero": "Femenino",
                "telefono": "11-5555-1006",
                "email": "lsanchez@email.com",
                "direccion": "Calle Lavalle 456, CABA",
                "obra_social": "Swiss Medical",
                "numero_afiliado": "SM-667788",
            },
            {
                "nombre_completo": "Diego Torres",
                "dni": "29567890",
                "fecha_nacimiento": date(1983, 2, 28),
                "genero": "Masculino",
                "telefono": "11-5555-1007",
                "email": "dtorres@email.com",
                "direccion": "Av. Callao 123, CABA",
                "obra_social": "OSDE",
                "numero_afiliado": "OSDE-990011",
            },
            {
                "nombre_completo": "Valentina Ruiz",
                "dni": "36123890",
                "fecha_nacimiento": date(1995, 6, 8),
                "genero": "Femenino",
                "telefono": "11-5555-1008",
                "email": "vruiz@email.com",
                "direccion": "Av. de Mayo 567, CABA",
                "obra_social": "Galeno",
                "numero_afiliado": "GAL-223344",
            },
            {
                "nombre_completo": "Martín Herrera",
                "dni": "31234567",
                "fecha_nacimiento": date(1987, 12, 1),
                "genero": "Masculino",
                "telefono": "11-5555-1009",
                "email": "mherrera@email.com",
                "direccion": "Calle Tucumán 890, CABA",
                "obra_social": "Medifé",
                "numero_afiliado": "MED-556677",
            },
            {
                "nombre_completo": "Lucía Romero",
                "dni": "34890123",
                "fecha_nacimiento": date(1993, 4, 17),
                "genero": "Femenino",
                "telefono": "11-5555-1010",
                "email": "lromero@email.com",
                "direccion": "Av. Pueyrredón 234, CABA",
                "obra_social": "OSDE",
                "numero_afiliado": "OSDE-778899",
            },
        ]

        patients = []
        for p in patients_data:
            patient = Patient(**p)
            db.add(patient)
            patients.append(patient)
        db.flush()

        print(f"   ✅ {len(patients)} pacientes creados")

        # ========================================
        # REGISTROS CLÍNICOS
        # ========================================
        clinical_data = [
            {"paciente_id": patients[0].id, "medico_id": doctors[0].id, "fecha": date(2025, 6, 10), "diagnostico": "Miopía leve bilateral", "pedidos_medicos": "Prescripción de lentes correctivos.", "observaciones": "Control en 6 meses."},
            {"paciente_id": patients[1].id, "medico_id": doctors[1].id, "fecha": date(2025, 8, 20), "diagnostico": "Síndrome de ojo seco", "pedidos_medicos": "Se recetan lágrimas artificiales.", "observaciones": "Evaluación en 3 meses."},
            {"paciente_id": patients[2].id, "medico_id": doctors[0].id, "fecha": date(2025, 11, 5), "diagnostico": "Astigmatismo", "pedidos_medicos": "Actualización de lentes.", "observaciones": "Control anual."},
            {"paciente_id": patients[3].id, "medico_id": doctors[2].id, "fecha": date(2026, 1, 12), "diagnostico": "Presión intraocular", "pedidos_medicos": "Se solicita campo visual y OCT.", "observaciones": "Derivación a glaucoma."},
            {"paciente_id": patients[0].id, "medico_id": doctors[0].id, "fecha": date(2026, 3, 5), "diagnostico": "Control de miopía", "pedidos_medicos": "", "observaciones": "Sin cambios. Mantener corrección actual."},
        ]

        for c in clinical_data:
            record = ClinicalRecord(**c)
            db.add(record)

        print("   ✅ Registros clínicos creados")

        # ========================================
        # TURNOS (15 turnos en distintos estados)
        # ========================================
        # ========================================
        # ASIGNACIONES (Consultorios)
        # ========================================
        today = date.today()
        # Calcular lunes de esta semana
        monday = today - timedelta(days=today.weekday())

        for i, doc in enumerate(doctors):
            # Asignar consultorios por hoy y dias aledaños para todos los docs
            db.add(DoctorAssignment(medico_id=doc.id, fecha=today, consultorio_numero=str(i+1)))
            db.add(DoctorAssignment(medico_id=doc.id, fecha=monday, consultorio_numero=str(i+2)))
        db.flush()
        print("   ✅ Asignaciones de consultorio creadas")

        appointments_data = [
            # Turnos pasados (completados/cancelados)
            {"paciente_id": patients[0].id, "medico_id": doctors[0].id, "fecha": monday - timedelta(days=7), "hora": time(9, 0), "estado": "completado", "motivo": "Control de vista"},
            {"paciente_id": patients[1].id, "medico_id": doctors[1].id, "fecha": monday - timedelta(days=7), "hora": time(10, 0), "estado": "completado", "motivo": "Fondo de ojo"},
            {"paciente_id": patients[2].id, "medico_id": doctors[0].id, "fecha": monday - timedelta(days=6), "hora": time(8, 30), "estado": "completado", "motivo": "Revisión anual"},
            {"paciente_id": patients[3].id, "medico_id": doctors[2].id, "fecha": monday - timedelta(days=5), "hora": time(11, 0), "estado": "cancelado", "motivo": "Control de presión ocular"},
            {"paciente_id": patients[4].id, "medico_id": doctors[0].id, "fecha": monday - timedelta(days=4), "hora": time(14, 0), "estado": "completado", "motivo": "Prescripción de lentes"},

            # Turnos de esta semana (pendientes / confirmados / en_espera)
            {"paciente_id": patients[5].id, "medico_id": doctors[0].id, "fecha": monday, "hora": time(9, 0), "estado": "confirmado", "motivo": "Primera consulta"},
            {"paciente_id": patients[6].id, "medico_id": doctors[1].id, "fecha": monday, "hora": time(9, 30), "estado": "confirmado", "motivo": "Control de retina"},
            {"paciente_id": patients[7].id, "medico_id": doctors[2].id, "fecha": monday + timedelta(days=1), "hora": time(10, 0), "estado": "en_espera", "motivo": "Estudio de glaucoma"},
            {"paciente_id": patients[8].id, "medico_id": doctors[0].id, "fecha": monday + timedelta(days=2), "hora": time(8, 0), "estado": "en_espera", "motivo": "Control post-operatorio"},
            {"paciente_id": patients[9].id, "medico_id": doctors[1].id, "fecha": monday + timedelta(days=2), "hora": time(11, 0), "estado": "confirmado", "motivo": "Tomografía óptica"},

            # Turnos futuros
            {"paciente_id": patients[0].id, "medico_id": doctors[2].id, "fecha": monday + timedelta(days=3), "hora": time(15, 0), "estado": "pendiente", "motivo": "Evaluación de glaucoma"},
            {"paciente_id": patients[1].id, "medico_id": doctors[0].id, "fecha": monday + timedelta(days=4), "hora": time(9, 0), "estado": "pendiente", "motivo": "Control semestral"},
            {"paciente_id": patients[3].id, "medico_id": doctors[1].id, "fecha": monday + timedelta(days=4), "hora": time(14, 30), "estado": "confirmado", "motivo": "Inyección intravítrea"},
            {"paciente_id": patients[5].id, "medico_id": doctors[2].id, "fecha": monday + timedelta(days=7), "hora": time(10, 0), "estado": "pendiente", "motivo": "Control de presión ocular"},
            {"paciente_id": patients[2].id, "medico_id": doctors[0].id, "fecha": monday + timedelta(days=8), "hora": time(8, 30), "estado": "pendiente", "motivo": "Actualización de lentes"},
        ]

        for a in appointments_data:
            appointment = Appointment(**a)
            db.add(appointment)

        print(f"   ✅ {len(appointments_data)} turnos creados")

        # ========================================
        # USUARIOS DEL SISTEMA
        # ========================================
        users_data = [
            # Admin
            {
                "email": "admin@alvear.com",
                "password_hash": hash_password("admin123"),
                "rol": "admin",
                "activo": True,
            },
            # Recepcionista
            {
                "email": "recepcion@alvear.com",
                "password_hash": hash_password("recepcion123"),
                "rol": "recepcionista",
                "activo": True,
            },
            # Médicos
            {
                "email": doctors[0].email,
                "password_hash": hash_password("medico123"),
                "rol": "medico",
                "medico_id": doctors[0].id,
                "activo": True,
            },
            {
                "email": doctors[1].email,
                "password_hash": hash_password("medico123"),
                "rol": "medico",
                "medico_id": doctors[1].id,
                "activo": True,
            },
            {
                "email": doctors[2].email,
                "password_hash": hash_password("medico123"),
                "rol": "medico",
                "medico_id": doctors[2].id,
                "activo": True,
            },
            # Pacientes con login (primeros 3)
            {
                "email": patients[0].email,
                "password_hash": hash_password("paciente123"),
                "rol": "paciente",
                "paciente_id": patients[0].id,
                "activo": True,
            },
            {
                "email": patients[1].email,
                "password_hash": hash_password("paciente123"),
                "rol": "paciente",
                "paciente_id": patients[1].id,
                "activo": True,
            },
            {
                "email": patients[2].email,
                "password_hash": hash_password("paciente123"),
                "rol": "paciente",
                "paciente_id": patients[2].id,
                "activo": True,
            },
        ]

        for u in users_data:
            user = User(**u)
            db.add(user)

        db.commit()
        print(f"   ✅ {len(users_data)} usuarios creados")

        print("\n✨ Seed completado exitosamente!")
        print("\n📋 Credenciales de acceso:")
        print("   ┌─────────────────────────────────────────────────────┐")
        print("   │ Admin:        admin@alvear.com / admin123          │")
        print("   │ Recepcionista: recepcion@alvear.com / recepcion123 │")
        print("   │ Paciente:     jperez@email.com / paciente123       │")
        print("   │ Médicos:      garcia@clinicaalvear.com / medico123 │")
        print("   └─────────────────────────────────────────────────────┘")

    except Exception as e:
        db.rollback()
        print(f"❌ Error durante seed: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed()
