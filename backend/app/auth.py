import jwt
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pwdlib import PasswordHash
from pydantic import BaseModel, ConfigDict, EmailStr, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.config import settings
from app.core.database import get_db
from app.models import User

router = APIRouter(prefix="/auth", tags=["authentication"])
bearer = HTTPBearer(auto_error=False)
password_hasher = PasswordHash.recommended()

class RegisterInput(BaseModel):
    email: EmailStr
    display_name: str = Field(min_length=2, max_length=80)
    password: str = Field(min_length=10, max_length=128)

class LoginInput(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)

class UserOutput(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    display_name: str

def make_token(user: User) -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode({"sub": str(user.id), "iat": now, "exp": now + timedelta(hours=12)}, settings.jwt_secret_key, algorithm="HS256")

def auth_response(user: User) -> dict:
    return {"access_token": make_token(user), "token_type": "bearer", "user": UserOutput.model_validate(user).model_dump()}

async def apply_auth_limit(request: Request):
    try:
        redis = request.app.state.redis
        key = f"auth:{request.client.host if request.client else 'unknown'}"
        count = await redis.incr(key)
        if count == 1:
            await redis.expire(key, 60)
        if count > 12:
            raise HTTPException(status_code=429, detail="Слишком много попыток. Подожди минуту.")
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=503, detail="Сервис авторизации временно недоступен.")

@router.post("/register", dependencies=[Depends(apply_auth_limit)])
async def register(payload: RegisterInput, db: AsyncSession = Depends(get_db)):
    email = payload.email.lower().strip()
    if await db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status_code=409, detail="Аккаунт с такой почтой уже существует.")
    user = User(email=email, display_name=payload.display_name.strip(), password_hash=password_hasher.hash(payload.password))
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return auth_response(user)

@router.post("/login", dependencies=[Depends(apply_auth_limit)])
async def login(payload: LoginInput, db: AsyncSession = Depends(get_db)):
    user = await db.scalar(select(User).where(User.email == payload.email.lower().strip()))
    if not user or not password_hasher.verify(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Неверная почта или пароль.")
    return auth_response(user)

async def get_current_user(credentials: HTTPAuthorizationCredentials | None = Depends(bearer), db: AsyncSession = Depends(get_db)) -> User:
    if credentials is None:
        raise HTTPException(status_code=401, detail="Войди в аккаунт.")
    try:
        payload = jwt.decode(credentials.credentials, settings.jwt_secret_key, algorithms=["HS256"])
        user_id = int(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        raise HTTPException(status_code=401, detail="Сессия истекла. Войди снова.")
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=401, detail="Пользователь не найден.")
    return user

@router.get("/me")
async def me(user: User = Depends(get_current_user)):
    return UserOutput.model_validate(user)
