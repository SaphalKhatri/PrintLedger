from decimal import Decimal
from functools import lru_cache
from typing import Literal
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    RESEND_API_KEY: str = ""
    EMAIL_FROM: str = ""

    DATABASE_URL: str
    JWT_SECRET: str
    JWT_EXPIRE_HOURS: int = 12

    GOOGLE_CLIENT_ID: str
    GOOGLE_CLIENT_SECRET: str
    GOOGLE_REDIRECT_URI: str = "https://print-ledger-backend.vercel.app/auth/google/callback"

    COOKIE_NAME: str = "printledger_session"
    COOKIE_SECURE: bool = True
    COOKIE_SAMESITE: Literal["lax", "strict", "none"] = "lax"

    ADMIN_EMAIL: str = "khatrisaphal92@gmail.com"
    FRONTEND_URL: str = "http://localhost:5173"
    UPLOAD_DIR: str = "uploads"

    BW_PRICE: Decimal = Decimal("5.00")
    COLOR_PRICE: Decimal = Decimal("15.00")

    MAX_FILE_BYTES: int = 50 * 1024 * 1024
    MAX_PAGES: int = 5000


@lru_cache
def get_settings() -> Settings:
    return Settings()