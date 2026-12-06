import uuid
from datetime import datetime, timezone

from sqlalchemy import JSON, DateTime, Float, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Job(Base):
    __tablename__ = "jobs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    title: Mapped[str] = mapped_column(String(255), index=True, nullable=False)
    department: Mapped[str] = mapped_column(String(120), default="Engineering", nullable=False)
    location: Mapped[str] = mapped_column(String(150), default="Remote / Hybrid", nullable=False)
    employment_type: Mapped[str] = mapped_column(String(60), default="Full-time", nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    required_skills: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    preferred_skills: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    min_experience_years: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    qualification: Mapped[str] = mapped_column(String(255), default="Bachelor's Degree in Computer Science or related field", nullable=False)
    scoring_weights: Mapped[dict] = mapped_column(
        JSON,
        default=lambda: {"skills": 0.50, "experience": 0.20, "projects": 0.20, "education": 0.10},
        nullable=False,
    )
    status: Mapped[str] = mapped_column(String(40), default="open", index=True, nullable=False)
    created_by: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    resumes = relationship("Resume", back_populates="job", cascade="all, delete-orphan")
    match_results = relationship("MatchResult", back_populates="job", cascade="all, delete-orphan")
    screening_runs = relationship("ScreeningRun", back_populates="job", cascade="all, delete-orphan")
