from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.auth import get_current_user
from app.core.database import get_db
from app.models import Note, User

router = APIRouter(prefix="/notes", tags=["notes"])

class NoteInput(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    subject: str = Field(default="Без предмета", max_length=80)
    content: str = Field(default="", max_length=30000)

def note_dict(note: Note):
    return {"id": note.id, "title": note.title, "subject": note.subject, "content": note.content, "created_at": note.created_at, "updated_at": note.updated_at}

@router.get("")
async def list_notes(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    rows = await db.scalars(select(Note).where(Note.user_id == user.id).order_by(Note.updated_at.desc()))
    return [note_dict(n) for n in rows.all()]

@router.post("")
async def create_note(payload: NoteInput, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    note = Note(user_id=user.id, title=payload.title.strip(), subject=payload.subject.strip() or "Без предмета", content=payload.content)
    db.add(note)
    await db.commit()
    await db.refresh(note)
    return note_dict(note)

@router.put("/{note_id}")
async def update_note(note_id: int, payload: NoteInput, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    note = await db.scalar(select(Note).where(Note.id == note_id, Note.user_id == user.id))
    if not note:
        raise HTTPException(status_code=404, detail="Конспект не найден.")
    note.title = payload.title.strip()
    note.subject = payload.subject.strip() or "Без предмета"
    note.content = payload.content
    await db.commit()
    await db.refresh(note)
    return note_dict(note)

@router.delete("/{note_id}")
async def delete_note(note_id: int, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    note = await db.scalar(select(Note).where(Note.id == note_id, Note.user_id == user.id))
    if not note:
        raise HTTPException(status_code=404, detail="Конспект не найден.")
    await db.delete(note)
    await db.commit()
    return {"deleted": True}
