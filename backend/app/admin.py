from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.auth import get_current_user
from app.core.config import settings
from app.core.database import get_db
from app.models import ChatMessage, Note, QuizAttempt, StudyTask, User

router = APIRouter(prefix="/admin", tags=["admin"])

def is_admin(user: User) -> bool:
    allowed = {email.strip().lower() for email in settings.admin_emails.split(",") if email.strip()}
    return user.email.lower() in allowed

@router.get("/me")
async def admin_status(user: User = Depends(get_current_user)):
    return {"is_admin": is_admin(user)}

@router.get("/overview")
async def overview(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    if not is_admin(user):
        raise HTTPException(status_code=403, detail="Недостаточно прав.")
    users = await db.scalar(select(func.count(User.id))) or 0
    notes = await db.scalar(select(func.count(Note.id))) or 0
    questions = await db.scalar(select(func.count(ChatMessage.id)).where(ChatMessage.role == "user")) or 0
    quizzes = await db.scalar(select(func.count(QuizAttempt.id))) or 0
    tasks = await db.scalar(select(func.count(StudyTask.id))) or 0
    return {"users":users,"notes":notes,"questions":questions,"quizzes":quizzes,"tasks":tasks}
