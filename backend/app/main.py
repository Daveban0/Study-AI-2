from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from redis.asyncio import Redis
from sqlalchemy import text
from app.auth import router as auth_router
from app.ai import router as ai_router
from app.chat_history import router as history_router
from app.notes import router as notes_router
from app.tasks import router as tasks_router
from app.stats import router as stats_router
from app.documents import router as documents_router
from app.quizzes import router as quizzes_router
from app.core.config import settings
from app.core.database import engine
from app.models import Base

@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.redis = Redis.from_url(settings.redis_url, decode_responses=True)
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
    yield
    await app.state.redis.aclose()
    await engine.dispose()

app = FastAPI(title=settings.app_name, version="0.2.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=settings.allowed_origins, allow_credentials=True, allow_methods=["GET","POST","PUT","PATCH","DELETE","OPTIONS"], allow_headers=["Authorization","Content-Type"])
app.include_router(auth_router, prefix=settings.api_prefix)
app.include_router(ai_router, prefix=settings.api_prefix)
app.include_router(history_router, prefix=settings.api_prefix)
app.include_router(notes_router, prefix=settings.api_prefix)
app.include_router(tasks_router, prefix=settings.api_prefix)
app.include_router(stats_router, prefix=settings.api_prefix)
app.include_router(documents_router, prefix=settings.api_prefix)
app.include_router(quizzes_router, prefix=settings.api_prefix)

@app.get("/")
async def root():
    return {"name": settings.app_name, "docs": "/docs", "health": f"{settings.api_prefix}/health"}

@app.get(f"{settings.api_prefix}/health")
async def health():
    checks = {"api":"ok","database":"unknown","redis":"unknown"}
    try:
        async with engine.connect() as connection:
            await connection.execute(text("SELECT 1"))
        checks["database"]="ok"
    except Exception:
        checks["database"]="unavailable"
    try:
        await app.state.redis.ping()
        checks["redis"]="ok"
    except Exception:
        checks["redis"]="unavailable"
    healthy=all(value=="ok" for value in checks.values())
    return {"status":"ok" if healthy else "degraded","checks":checks}
