from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "TalentLens AI - Resume Screening & Candidate Matching"
    APP_ENV: str = "development"
    DEBUG: bool = False
    SECRET_KEY: str = "dev-secret-key-replace-in-production-min-32-chars"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 720
    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"

    DATABASE_URL: str = "sqlite:///./resume_screening.db"

    # Google Gemini API
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.5-flash-lite"
    GEMINI_MAX_RETRIES: int = 3
    GEMINI_TIMEOUT_SECONDS: int = 45

    # Google Drive API
    GOOGLE_DRIVE_ENABLED: bool = False
    GOOGLE_DRIVE_CREDENTIALS_FILE: str = ""
    GOOGLE_DRIVE_CREDENTIALS_JSON: str = ""
    GOOGLE_DRIVE_FOLDER_ID: str = ""
    GOOGLE_DRIVE_FOLDER_NAME: str = "AI_Resume_Screening_Vault"
    LOCAL_RESUME_VAULT_DIR: str = "./storage/resumes"

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def normalize_database_url(cls, value: str) -> str:
        if isinstance(value, str) and value.startswith("postgres://"):
            return "postgresql://" + value[len("postgres://") :]
        return value

    # Limits
    MAX_RESUME_SIZE_MB: int = 10
    MAX_FILES_PER_UPLOAD: int = 50

    # Default demo recruiter for initial seed
    DEFAULT_SEED_ADMIN_EMAIL: str = "recruiter@talentlens.ai"
    DEFAULT_SEED_ADMIN_PASSWORD: str = "Recruiter@2026"

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def max_resume_size_bytes(self) -> int:
        return self.MAX_RESUME_SIZE_MB * 1024 * 1024

    @property
    def local_vault_path(self) -> Path:
        path = Path(self.LOCAL_RESUME_VAULT_DIR)
        path.mkdir(parents=True, exist_ok=True)
        return path


@lru_cache
def get_settings() -> Settings:
    return Settings()
