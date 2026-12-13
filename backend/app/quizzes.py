import json
import re
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.ai import call_anthropic, call_gemini, call_openai_compatible
from app.auth import get_current_user
from app.core.config import settings
from app.core.database import get_db
from app.models import QuizAttempt, User

router = APIRouter(prefix="/quizzes", tags=["quizzes"])

class GenerateInput(BaseModel):
    topic: str = Field(min_length=2, max_length=180)
    question_count: int = Field(default=5, ge=3, le=10)

class AttemptInput(BaseModel):
    topic: str = Field(min_length=2, max_length=180)
    score: int = Field(ge=0)
    total: int = Field(ge=1, le=10)

@router.post("/generate")
async def generate(payload: GenerateInput, user: User = Depends(get_current_user)):
    prompt = (
        "Создай учебный тест на русском языке по теме: " + payload.topic + ". "
        f"Нужно ровно {payload.question_count} вопросов с четырьмя вариантами ответа. "
        "Верни только корректный JSON без Markdown по схеме: "
        '{"questions":[{"question":"...","options":["...","...","...","..."],"correct_index":0,"explanation":"..."}]}. '
        "correct_index — индекс правильного варианта от 0 до 3. Вопросы должны проверять понимание."
    )
    try:
        provider = settings.ai_provider.lower()
        if provider == "gemini":
            raw = await call_gemini(prompt)
        elif provider == "anthropic":
            raw = await call_anthropic(prompt)
        else:
            raw = await call_openai_compatible(prompt)
        match = re.search(r"\{.*\}", raw, re.S)
        if not match:
            raise ValueError("JSON not found")
        data = json.loads(match.group(0))
        questions = data.get("questions", [])
        if len(questions) != payload.question_count:
            raise ValueError("Wrong question count")
        for item in questions:
            if len(item.get("options", [])) != 4 or not 0 <= int(item.get("correct_index", -1)) <= 3:
                raise ValueError("Invalid question")
        return {"topic": payload.topic, "questions": questions}
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=502, detail="Не удалось подготовить тест. Попробуй ещё раз.")

@router.post("/attempt")
async def save_attempt(payload: AttemptInput, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    if payload.score > payload.total:
        raise HTTPException(status_code=422, detail="Баллы не могут быть больше количества вопросов.")
    attempt = QuizAttempt(user_id=user.id, topic=payload.topic, score=payload.score, total=payload.total)
    db.add(attempt)
    await db.commit()
    await db.refresh(attempt)
    return {"id":attempt.id,"topic":attempt.topic,"score":attempt.score,"total":attempt.total,"created_at":attempt.created_at}

@router.get("/history")
async def quiz_history(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    rows = await db.scalars(select(QuizAttempt).where(QuizAttempt.user_id==user.id).order_by(QuizAttempt.created_at.desc()).limit(50))
    return [{"id":x.id,"topic":x.topic,"score":x.score,"total":x.total,"created_at":x.created_at} for x in rows.all()]
