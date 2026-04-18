"""
Router de autenticación: login y datos del usuario actual.
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..schemas.auth import LoginRequest, TokenResponse, UserInfo
from ..services.auth_service import authenticate_user, create_access_token
from ..middleware.auth import get_current_user
from ..models.user import User

router = APIRouter(prefix="/api/auth", tags=["Autenticación"])


@router.post("/login", response_model=TokenResponse)
def login(request: LoginRequest, db: Session = Depends(get_db)):
    """Autenticar usuario y retornar JWT."""
    user = authenticate_user(db, request.email, request.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Credenciales inválidas",
        )

    # Determinar nombre a mostrar
    if user.patient:
        nombre = user.patient.nombre_completo
    elif user.doctor:
        nombre = user.doctor.nombre_completo
    else:
        nombre = "Administrador"

    token = create_access_token(
        {"sub": str(user.id), "rol": user.rol, "email": user.email}
    )

    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user=UserInfo(
            id=user.id,
            email=user.email,
            rol=user.rol,
            nombre=nombre,
            paciente_id=user.paciente_id,
            medico_id=user.medico_id,
        ),
    )


@router.get("/me", response_model=UserInfo)
def get_me(current_user: User = Depends(get_current_user)):
    """Retorna la información del usuario autenticado."""
    if current_user.patient:
        nombre = current_user.patient.nombre_completo
    elif current_user.doctor:
        nombre = current_user.doctor.nombre_completo
    else:
        nombre = "Administrador"

    return UserInfo(
        id=current_user.id,
        email=current_user.email,
        rol=current_user.rol,
        nombre=nombre,
        paciente_id=current_user.paciente_id,
        medico_id=current_user.medico_id,
    )

@router.get("/users")
def get_users(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Listar todos los usuarios del sistema (para gestión de ausencias)."""
    users = db.query(User).all()
    results = []
    for u in users:
        nombre = u.nombre if hasattr(u, 'nombre') else u.email
        if u.patient: nombre = u.patient.nombre_completo
        elif u.doctor: nombre = u.doctor.nombre_completo
        elif u.rol == 'admin': nombre = "Administrador"
        
        results.append({
            "id": u.id,
            "nombre": nombre,
            "email": u.email,
            "rol": u.rol
        })
    return results
