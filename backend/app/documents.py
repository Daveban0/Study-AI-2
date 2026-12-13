from io import BytesIO
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pypdf import PdfReader
from app.auth import get_current_user
from app.models import User

router = APIRouter(prefix="/documents", tags=["documents"])
MAX_BYTES = 8 * 1024 * 1024
MAX_CHARS = 60000

@router.post("/extract")
async def extract_document(file: UploadFile = File(...), user: User = Depends(get_current_user)):
    filename = (file.filename or "").lower()
    if not filename.endswith((".pdf", ".txt")):
        raise HTTPException(status_code=415, detail="Пока поддерживаются только PDF и TXT.")
    raw = await file.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES:
        raise HTTPException(status_code=413, detail="Файл слишком большой. Максимум — 8 МБ.")
    try:
        if filename.endswith(".txt"):
            text = raw.decode("utf-8-sig")
        else:
            reader = PdfReader(BytesIO(raw))
            if len(reader.pages) > 100:
                raise HTTPException(status_code=413, detail="В PDF слишком много страниц. Максимум — 100.")
            text = "\n".join(page.extract_text() or "" for page in reader.pages)
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=400, detail="Не удалось прочитать файл. Возможно, он повреждён или защищён паролем.")
    text = text.strip()
    if not text:
        raise HTTPException(status_code=422, detail="В файле не найден извлекаемый текст.")
    return {"filename": file.filename, "text": text[:MAX_CHARS], "truncated": len(text) > MAX_CHARS}
