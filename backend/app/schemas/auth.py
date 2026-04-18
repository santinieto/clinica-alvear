"""Schemas Pydantic — Autenticación."""
from typing import Optional
from pydantic import BaseModel


class LoginRequest(BaseModel):
    email: str
    password: str


class UserInfo(BaseModel):
    id: int
    email: str
    rol: str
    nombre: str
    paciente_id: Optional[int] = None
    medico_id: Optional[int] = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    user: UserInfo
