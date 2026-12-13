import json\nimport base64
from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from httpx import AsyncClient, TimeoutException
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.auth import get_current_user
from app.core.config import settings
from app.core.database import get_db
from app.models import ChatMessage, User

router = APIRouter(prefix="/ai", tags=["AI tutor"])

class ChatInput(BaseModel):
    message: str = Field(min_length=1, max_length=6000)

SYSTEM_PROMPT = (
    "Ты — Study AI, доброжелательный учебный репетитор. "
    "Объясняй на русском простым языком, пошагово и с примерами. "
    "Сначала помогай понять ход решения, а не просто выдавай ответ. "
    "Если вопрос неоднозначен, задай один уточняющий вопрос. "
    "Не выдумывай факты; если не уверен, честно скажи об этом."
)

async def call_openai_compatible(message: str) -> str:
    if not settings.ai_api_key or not settings.ai_base_url or not settings.ai_chat_model:
        raise HTTPException(status_code=503, detail="ИИ временно не настроен. Попробуй позже.")
    base = settings.ai_base_url.rstrip("/")
    url = base if base.endswith("/chat/completions") else base + "/chat/completions"
    headers = {"Authorization": f"Bearer {settings.ai_api_key}", "Content-Type": "application/json"}
    payload = {"model": settings.ai_chat_model, "messages": [{"role":"system","content":SYSTEM_PROMPT},{"role":"user","content":message}], "temperature":0.4}
    async with AsyncClient(timeout=settings.ai_timeout) as client:
        response = await client.post(url, headers=headers, json=payload)
    if response.status_code == 429:
        raise HTTPException(status_code=503, detail="У ИИ временно закончилась доступная квота. Попробуй позже.")
    if response.status_code >= 400:
        raise HTTPException(status_code=502, detail="ИИ-провайдер временно недоступен.")
    data = response.json()
    return data["choices"][0]["message"]["content"]

async def call_gemini(message: str) -> str:
    if not settings.ai_api_key or not settings.ai_chat_model:
        raise HTTPException(status_code=503, detail="ИИ временно не настроен. Попробуй позже.")
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.ai_chat_model}:generateContent"
    payload = {"systemInstruction":{"parts":[{"text":SYSTEM_PROMPT}]},"contents":[{"parts":[{"text":message}]}]}
    async with AsyncClient(timeout=settings.ai_timeout) as client:
        response = await client.post(url, params={"key":settings.ai_api_key}, json=payload)
    if response.status_code == 429:
        raise HTTPException(status_code=503, detail="У ИИ временно закончилась доступная квота. Попробуй позже.")
    if response.status_code >= 400:
        raise HTTPException(status_code=502, detail="ИИ-провайдер временно недоступен.")
    return response.json()["candidates"][0]["content"]["parts"][0]["text"]

async def call_anthropic(message: str) -> str:
    if not settings.ai_api_key or not settings.ai_chat_model:
        raise HTTPException(status_code=503, detail="ИИ временно не настроен. Попробуй позже.")
    url = settings.ai_base_url or "https://api.anthropic.com/v1/messages"
    headers = {"x-api-key":settings.ai_api_key,"anthropic-version":"2023-06-01","content-type":"application/json"}
    payload = {"model":settings.ai_chat_model,"max_tokens":1800,"system":SYSTEM_PROMPT,"messages":[{"role":"user","content":message}]}
    async with AsyncClient(timeout=settings.ai_timeout) as client:
        response = await client.post(url, headers=headers, json=payload)
    if response.status_code == 429:
        raise HTTPException(status_code=503, detail="У ИИ временно закончилась доступная квота. Попробуй позже.")
    if response.status_code >= 400:
        raise HTTPException(status_code=502, detail="ИИ-провайдер временно недоступен.")
    return "".join(part.get("text","") for part in response.json().get("content",[]))

@router.post("/chat")
async def chat(payload: ChatInput, request: Request, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    try:
        key = f"ai-chat:{user.id}"
        count = await request.app.state.redis.incr(key)
        if count == 1:
            await request.app.state.redis.expire(key, 60)
        if count > 20:
            raise HTTPException(status_code=429, detail="Лимит сообщений на минуту достигнут. Подожди немного.")
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=503, detail="Сервис временно недоступен.")
    provider = settings.ai_provider.lower()
    try:
        if provider == "gemini":
            answer = await call_gemini(payload.message)
        elif provider == "anthropic":
            answer = await call_anthropic(payload.message)
        else:
            answer = await call_openai_compatible(payload.message)
    except TimeoutException:
        raise HTTPException(status_code=504, detail="ИИ не успел ответить. Попробуй ещё раз.")
    db.add(ChatMessage(user_id=user.id, role="user", content=payload.message))
    db.add(ChatMessage(user_id=user.id, role="assistant", content=answer))
    await db.commit()
    return {"answer": answer}


@router.post("/vision")
async def analyze_image(
    message: str = Form(default="Опиши изображение и помоги разобраться в его содержании."),
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
):
    allowed = {"image/jpeg", "image/png", "image/webp"}
    if file.content_type not in allowed:
        raise HTTPException(status_code=415, detail="Поддерживаются изображения JPG, PNG и WEBP.")
    raw = await file.read(6 * 1024 * 1024 + 1)
    if len(raw) > 6 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Изображение слишком большое. Максимум — 6 МБ.")
    if not settings.ai_api_key or not settings.ai_vision_model:
        raise HTTPException(status_code=503, detail="Модель для анализа изображений пока не настроена.")
    encoded = base64.b64encode(raw).decode("ascii")
    provider = settings.ai_provider.lower()
    try:
        if provider == "gemini":
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.ai_vision_model}:generateContent"
            payload = {"systemInstruction":{"parts":[{"text":SYSTEM_PROMPT}]},"contents":[{"parts":[{"text":message},{"inline_data":{"mime_type":file.content_type,"data":encoded}}]}]}
            async with AsyncClient(timeout=settings.ai_timeout) as client:
                response = await client.post(url, params={"key":settings.ai_api_key}, json=payload)
            if response.status_code == 429:
                raise HTTPException(status_code=503, detail="У ИИ временно закончилась доступная квота. Попробуй позже.")
            if response.status_code >= 400:
                raise HTTPException(status_code=502, detail="ИИ-провайдер временно недоступен.")
            answer = response.json()["candidates"][0]["content"]["parts"][0]["text"]
        elif provider == "anthropic":
            url = settings.ai_base_url or "https://api.anthropic.com/v1/messages"
            headers = {"x-api-key":settings.ai_api_key,"anthropic-version":"2023-06-01","content-type":"application/json"}
            payload = {"model":settings.ai_vision_model,"max_tokens":1800,"system":SYSTEM_PROMPT,"messages":[{"role":"user","content":[{"type":"image","source":{"type":"base64","media_type":file.content_type,"data":encoded}},{"type":"text","text":message}]}]}
            async with AsyncClient(timeout=settings.ai_timeout) as client:
                response = await client.post(url, headers=headers, json=payload)
            if response.status_code == 429:
                raise HTTPException(status_code=503, detail="У ИИ временно закончилась доступная квота. Попробуй позже.")
            if response.status_code >= 400:
                raise HTTPException(status_code=502, detail="ИИ-провайдер временно недоступен.")
            answer = "".join(part.get("text","") for part in response.json().get("content",[]))
        else:
            base = settings.ai_base_url.rstrip("/")
            url = base if base.endswith("/chat/completions") else base + "/chat/completions"
            headers = {"Authorization":f"Bearer {settings.ai_api_key}","Content-Type":"application/json"}
            image_url = f"data:{file.content_type};base64,{encoded}"
            payload = {"model":settings.ai_vision_model,"messages":[{"role":"system","content":SYSTEM_PROMPT},{"role":"user","content":[{"type":"text","text":message},{"type":"image_url","image_url":{"url":image_url}}]}],"temperature":0.3}
            async with AsyncClient(timeout=settings.ai_timeout) as client:
                response = await client.post(url,headers=headers,json=payload)
            if response.status_code == 429:
                raise HTTPException(status_code=503, detail="У ИИ временно закончилась доступная квота. Попробуй позже.")
            if response.status_code >= 400:
                raise HTTPException(status_code=502, detail="ИИ-провайдер временно недоступен.")
            answer = response.json()["choices"][0]["message"]["content"]
    except TimeoutException:
        raise HTTPException(status_code=504, detail="ИИ не успел обработать изображение. Попробуй ещё раз.")
    return {"answer":answer}
