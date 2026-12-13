from functools import lru_cache
from pydantic import model_validator\nfrom pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    app_name: str = "Study AI 2 API"
    environment: str = "development"
    api_prefix: str = "/api"
    cors_origins: str = "http://localhost:5173"
    database_url: str = "postgresql+asyncpg://study:study_dev_password@db:5432/study_ai"
    redis_url: str = "redis://redis:6379/0"
    jwt_secret_key: str = "development-only-change-before-deploy"\n    admin_emails: str = ""
    ai_provider: str = "openai_compatible"
    ai_api_key: str = ""
    ai_base_url: str = ""
    ai_chat_model: str = ""
    ai_vision_model: str = ""
    ai_timeout: int = 60
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore", case_sensitive=False)
    @property
    def allowed_origins(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

@lru_cache
def get_settings() -> Settings:
    return Settings()

settings = get_settings()
