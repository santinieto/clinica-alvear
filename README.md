# Centro Oftalmológico Alvear — Sistema de Recepción Médica

Sistema web completo de gestión de turnos y recepción para centro oftalmológico.

![Python](https://img.shields.io/badge/Python-3.10+-blue)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-green)
![SQLite](https://img.shields.io/badge/SQLite-3-lightgrey)

## Levantar el servidor

```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python -m app.seed
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

## 🏗️ Arquitectura

| Componente        | Tecnología                                         |
| ----------------- | -------------------------------------------------- |
| **Backend**       | Python 3.10+, FastAPI, SQLAlchemy 2.0, Pydantic v2 |
| **Frontend**      | HTML5, CSS3, JavaScript vanilla (ES6+)             |
| **Base de datos** | SQLite (migrable a PostgreSQL)                     |
| **Autenticación** | JWT (python-jose) + bcrypt                         |
| **Servidor**      | Uvicorn (ASGI)                                     |

### Decisiones técnicas

- **FastAPI** sobre Django: para una API REST pura es más liviano, moderno y con documentación automática (OpenAPI/Swagger).
- **Frontend vanilla**: sin build step, sin dependencias, tiempo de carga instantáneo. Ideal para una aplicación interna.
- **SQLAlchemy 2.0**: ORM maduro con soporte completo de relaciones, migraciones (Alembic) y tipado.
- **SQLite**: zero-config para desarrollo. Migrar a PostgreSQL solo requiere cambiar `DATABASE_URL`.

## 📁 Estructura del proyecto

```
ClinicaAlvear/
├── backend/
│   ├── app/
│   │   ├── main.py              # App FastAPI + rutas + static files
│   │   ├── config.py            # Configuración central
│   │   ├── database.py          # SQLAlchemy engine/session
│   │   ├── seed.py              # Datos de prueba
│   │   ├── models/              # Modelos ORM
│   │   ├── schemas/             # Schemas Pydantic
│   │   ├── routers/             # Endpoints API
│   │   ├── services/            # Lógica de negocio
│   │   └── middleware/          # Autenticación JWT
│   └── requirements.txt
├── frontend/
│   ├── index.html               # Login
│   ├── dashboard.html           # Panel admin/recepcionista
│   ├── patient-portal.html      # Portal del paciente
│   ├── css/styles.css           # Design system completo
│   └── js/                      # Módulos JavaScript
└── README.md
```

## 🚀 Instalación y ejecución

### Requisitos previos

- Python 3.10 o superior (se probó con Python 3.12)
- pip
- Windows PowerShell o terminal similar

### Pasos

```bash
# 1. Clonar o descargar el proyecto
cd ClinicaAlvear

# 2. Crear entorno virtual
cd backend
python -m venv venv

# Windows:
venv\Scripts\activate
# Linux/Mac:
# source venv/bin/activate

# 3. Instalar dependencias
pip install -r requirements.txt

# 4. Cargar datos de prueba
python -m app.seed

# 5. Iniciar servidor
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

### Abrir en el navegador

- **Aplicación**: http://localhost:8000
- **API Docs (Swagger)**: http://localhost:8000/docs
- **API Docs (ReDoc)**: http://localhost:8000/redoc

## 🔑 Credenciales de prueba

| Rol               | Email                | Contraseña   |
| ----------------- | -------------------- | ------------ |
| **Admin**         | admin@alvear.com     | admin123     |
| **Recepcionista** | recepcion@alvear.com | recepcion123 |
| **Paciente**      | jperez@email.com     | paciente123  |
| **Paciente**      | mgomez@email.com     | paciente123  |
| **Paciente**      | rfernandez@email.com | paciente123  |

## 📋 Módulos

### A) Autenticación

- Login con email + contraseña
- JWT con expiración de 8 horas
- 3 roles: admin, recepcionista, paciente

### B) Gestión de Turnos (admin/recepcionista)

- Calendario visual semanal con colores por estado
- Crear, editar y cancelar turnos
- Filtros por médico, fecha y estado
- Validación de disponibilidad en tiempo real

### C) Portal del Paciente

- Ver próximos turnos y pasados
- Solicitar turno con wizard guiado (médico → fecha → horario → confirmar)
- Cancelar turnos pendientes
- Ver historia clínica y datos personales

### D) Gestión de Pacientes (admin/recepcionista)

- Búsqueda por nombre o DNI
- Alta y edición con datos completos
- Historia clínica y historial de turnos

### E) Gestión de Médicos (admin)

- ABM de médicos
- Configuración de disponibilidad horaria por día

## 🔌 API REST

Documentación interactiva completa en `/docs` (Swagger UI).

### Endpoints principales

| Método   | Ruta                                       | Descripción           |
| -------- | ------------------------------------------ | --------------------- |
| POST     | `/api/auth/login`                          | Autenticación         |
| GET      | `/api/auth/me`                             | Usuario actual        |
| GET/POST | `/api/patients`                            | CRUD pacientes        |
| GET/PUT  | `/api/patients/{id}`                       | Detalle y edición     |
| GET/POST | `/api/patients/{id}/clinical-records`      | Historia clínica      |
| GET/POST | `/api/doctors`                             | CRUD médicos          |
| PUT      | `/api/doctors/{id}/availability`           | Configurar horarios   |
| GET      | `/api/doctors/{id}/available-slots?fecha=` | Horarios libres       |
| GET/POST | `/api/appointments`                        | CRUD turnos           |
| PATCH    | `/api/appointments/{id}/cancel`            | Cancelar turno        |
| GET      | `/api/appointments/my`                     | Mis turnos (paciente) |
| GET      | `/api/appointments/stats`                  | Estadísticas          |

## 🗃️ Base de datos

### Entidades

- **patients**: datos personales + obra social
- **doctors**: datos profesionales
- **availabilities**: horarios por día (FK → doctors)
- **appointments**: turnos con estado (FK → patients, doctors)
- **users**: autenticación + roles (FK → patients o doctors)
- **clinical_records**: historia clínica (FK → patients)

### Migración a PostgreSQL

```python
# En config.py, cambiar DATABASE_URL:
DATABASE_URL = "postgresql://user:pass@localhost:5432/clinica_alvear"
```

Luego ejecutar las migraciones con Alembic.

## 🔮 Extensibilidad

### Notificaciones por email

Agregar un servicio SMTP (SendGrid, Mailgun, o Amazon SES) para:

- Confirmación de turno
- Recordatorio 24h antes
- Notificación de cancelación

### App móvil

La API REST es consumible directamente desde React Native, Flutter o cualquier cliente móvil. Solo se necesita implementar el frontend móvil.

### Integración con obras sociales

Agregar un módulo de validación de cobertura que consulte APIs externas para verificar:

- Estado del afiliado
- Cobertura del servicio
- Autorización previa

### Reports y analítica

Agregar endpoints de reportes (turnos por período, ingresos, médicos más solicitados) y un dashboard con gráficos.

## 📝 Datos de prueba incluidos

- **3 médicos** con disponibilidad L-V 08:00-16:00 (turnos de 30 min)
- **10 pacientes** con datos completos
- **15 turnos** distribuidos en distintos estados
- **5 registros clínicos** de ejemplo
- **5 usuarios** con distintos roles
