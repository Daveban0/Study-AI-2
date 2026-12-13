from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.auth import get_current_user
from app.core.database import get_db
from app.models import StudyTask, User

router = APIRouter(prefix="/tasks", tags=["study planner"])

class TaskInput(BaseModel):
    title: str = Field(min_length=1, max_length=180)
    subject: str = Field(default="Без предмета", max_length=80)
    due_at: datetime | None = None

def serialize(task: StudyTask):
    return {"id":task.id,"title":task.title,"subject":task.subject,"due_at":task.due_at,"completed":task.completed}

@router.get("")
async def list_tasks(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    rows = await db.scalars(select(StudyTask).where(StudyTask.user_id == user.id).order_by(StudyTask.due_at.asc()))
    return [serialize(t) for t in rows.all()]

@router.post("")
async def create_task(payload: TaskInput, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    task = StudyTask(user_id=user.id,title=payload.title.strip(),subject=payload.subject.strip() or "Без предмета",due_at=payload.due_at)
    db.add(task); await db.commit(); await db.refresh(task)
    return serialize(task)

@router.patch("/{task_id}/complete")
async def complete_task(task_id: int, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    task = await db.scalar(select(StudyTask).where(StudyTask.id==task_id,StudyTask.user_id==user.id))
    if not task: raise HTTPException(status_code=404,detail="Задача не найдена.")
    task.completed = not task.completed
    await db.commit()
    return serialize(task)

@router.delete("/{task_id}")
async def delete_task(task_id: int, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    task = await db.scalar(select(StudyTask).where(StudyTask.id==task_id,StudyTask.user_id==user.id))
    if not task: raise HTTPException(status_code=404,detail="Задача не найдена.")
    await db.delete(task); await db.commit()
    return {"deleted":True}
