from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.auth import get_current_user
from app.core.database import get_db
from app.models import ChatMessage, Note, StudyTask, User, QuizAttempt

router = APIRouter(prefix="/stats", tags=["statistics"])

@router.get("/summary")
async def summary(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    notes = await db.scalar(select(func.count(Note.id)).where(Note.user_id == user.id)) or 0
    tasks_total = await db.scalar(select(func.count(StudyTask.id)).where(StudyTask.user_id == user.id)) or 0
    tasks_done = await db.scalar(select(func.count(StudyTask.id)).where(StudyTask.user_id == user.id, StudyTask.completed.is_(True))) or 0
    questions = await db.scalar(select(func.count(ChatMessage.id)).where(ChatMessage.user_id == user.id, ChatMessage.role == "user")) or 0
    quizzes = await db.scalar(select(func.count(QuizAttempt.id)).where(QuizAttempt.user_id == user.id)) or 0
    return {"notes": notes, "tasks_total": tasks_total, "tasks_completed": tasks_done, "questions": questions, "quizzes": quizzes}
