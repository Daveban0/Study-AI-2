from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.auth import get_current_user
from app.core.database import get_db
from app.models import ChatMessage, User

router = APIRouter(prefix="/ai", tags=["AI tutor"])

@router.get("/history")
async def history(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    rows = await db.scalars(select(ChatMessage).where(ChatMessage.user_id == user.id).order_by(ChatMessage.created_at.desc()).limit(100))
    return [{"id": row.id, "role": row.role, "content": row.content, "created_at": row.created_at} for row in reversed(rows.all())]
