from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import create_access_token, hash_password, verify_password
from app.models import User
from app.schemas.auth import (
    IntegrationStatusResponse,
    LoginRequest,
    RegisterRequest,
    TokenResponse,
    UserResponse,
    UserSettingsUpdate,
)
from app.services.drive_service import drive_storage_service
from app.services.gemini_service import gemini_service

router = APIRouter(prefix="/api/auth", tags=["Authentication & Settings"])
settings = get_settings()


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == payload.email.lower().strip()))
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated.",
        )

    token = create_access_token(subject=user.id, extra_claims={"role": user.role, "email": user.email})
    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    email_norm = payload.email.lower().strip()
    existing = db.scalar(select(User).where(User.email == email_norm))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        email=email_norm,
        full_name=payload.full_name.strip(),
        hashed_password=hash_password(payload.password),
        role="recruiter",
        company_name=payload.company_name.strip(),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(subject=user.id, extra_claims={"role": user.role, "email": user.email})
    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return UserResponse.model_validate(current_user)


@router.put("/settings", response_model=UserResponse)
def update_settings(
    payload: UserSettingsUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()
    if payload.company_name is not None:
        current_user.company_name = payload.company_name.strip()

    updated_settings = dict(current_user.settings_json or {})
    if payload.default_weights is not None:
        total = sum(payload.default_weights.values())
        if abs(total - 1.0) > 0.01:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Default scoring weights must sum to 1.0.",
            )
        updated_settings["default_weights"] = payload.default_weights
    if payload.min_shortlist_score is not None:
        updated_settings["min_shortlist_score"] = payload.min_shortlist_score
    if payload.auto_screen_on_upload is not None:
        updated_settings["auto_screen_on_upload"] = payload.auto_screen_on_upload
    if payload.email_notifications is not None:
        updated_settings["email_notifications"] = payload.email_notifications

    current_user.settings_json = updated_settings
    db.commit()
    db.refresh(current_user)
    return UserResponse.model_validate(current_user)


@router.get("/integrations", response_model=IntegrationStatusResponse)
def get_integration_status(current_user: User = Depends(get_current_user)):
    db_dialect = "postgresql" if "postgres" in settings.DATABASE_URL.lower() else "sqlite"
    return IntegrationStatusResponse(
        gemini_configured=gemini_service.is_configured(),
        gemini_model=settings.GEMINI_MODEL,
        google_drive_enabled=settings.GOOGLE_DRIVE_ENABLED,
        google_drive_configured=drive_storage_service.is_configured(),
        google_drive_folder_id=settings.GOOGLE_DRIVE_FOLDER_ID or None,
        google_drive_folder_name=settings.GOOGLE_DRIVE_FOLDER_NAME,
        database_dialect=db_dialect,
    )
