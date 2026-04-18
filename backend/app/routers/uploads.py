"""
Router para subida de archivos (imágenes médicas, PDFs de estudios).
"""
import os
import uuid
from typing import Optional
from pathlib import Path
from fastapi import APIRouter, Depends, UploadFile, File, HTTPException, status

from ..models.user import User
from ..middleware.auth import get_current_user, require_roles

router = APIRouter(prefix="/api/upload", tags=["Uploads"])

UPLOAD_DIR = Path(__file__).resolve().parent.parent.parent / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


@router.post("")
async def upload_file(
    file: UploadFile = File(...),
    current_user: User = Depends(require_roles("admin", "medico", "recepcionista")),
):
    """Sube un archivo y retorna su URL estática."""
    if not file:
        raise HTTPException(status_code=400, detail="Ningún archivo seleccionado")

    # Simple validation against basic extensions
    allowed_exts = {".pdf", ".jpg", ".jpeg", ".png"}
    ext = Path(file.filename).suffix.lower()
    if ext not in allowed_exts:
        raise HTTPException(
            status_code=400, 
            detail=f"Extensión no permitida. Solo se permite: {', '.join(allowed_exts)}"
        )

    # Generate unique filename
    safe_filename = f"{uuid.uuid4().hex}{ext}"
    file_path = UPLOAD_DIR / safe_filename

    try:
        # Save file chunks to avoid memory overload
        with file_path.open("wb") as buffer:
            while content := await file.read(1024 * 1024):  # 1MB chunks
                buffer.write(content)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error al guardar archivo: {str(e)}")

    # Regresar el path relativo para acceder estáticamente
    return {"url": f"/uploads/{safe_filename}", "filename": file.filename}
