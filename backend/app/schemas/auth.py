from datetime import datetime
from typing import Any, Dict, Optional

from pydantic import BaseModel, EmailStr, Field


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)


class RegisterRequest(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=8, max_length=128)
    company_name: str = Field(default="TalentLens Recruiting", max_length=150)


class UserSettingsUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    company_name: Optional[str] = Field(default=None, max_length=150)
    default_weights: Optional[Dict[str, float]] = None
    min_shortlist_score: Optional[float] = Field(default=None, ge=0, le=100)
    auto_screen_on_upload: Optional[bool] = None
    email_notifications: Optional[bool] = None


class UserResponse(BaseModel):
    id: str
    email: EmailStr
    full_name: str
    role: str
    company_name: str
    is_active: bool
    settings_json: Dict[str, Any]
    created_at: datetime

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class IntegrationStatusResponse(BaseModel):
    gemini_configured: bool
    gemini_model: str
    google_drive_enabled: bool
    google_drive_configured: bool
    google_drive_folder_id: Optional[str] = None
    google_drive_folder_name: str
    database_dialect: str
