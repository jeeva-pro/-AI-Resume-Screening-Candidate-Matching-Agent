import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Resume(Base):
    __tablename__ = "resumes"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    job_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("jobs.id"), index=True, nullable=True)
    candidate_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("candidates.id"), index=True, nullable=True)
    uploaded_by: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False)

    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    mime_type: Mapped[str] = mapped_column(String(100), default="application/pdf", nullable=False)
    file_hash: Mapped[str] = mapped_column(String(64), index=True, nullable=False)

    # Storage metadata (Google Drive primary + local vault fallback)
    storage_provider: Mapped[str] = mapped_column(String(40), default="local_vault", nullable=False)
    drive_file_id: Mapped[str | None] = mapped_column(String(255), index=True, nullable=True)
    drive_web_view_link: Mapped[str | None] = mapped_column(String(500), nullable=True)
    local_file_path: Mapped[str | None] = mapped_column(String(500), nullable=True)

    # PyMuPDF Extraction metadata
    extraction_status: Mapped[str] = mapped_column(String(40), default="pending", index=True, nullable=False)
    extraction_error: Mapped[str | None] = mapped_column(Text, nullable=True)
    extracted_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    page_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    job = relationship("Job", back_populates="resumes")
    candidate = relationship("Candidate", back_populates="resumes")
    match_results = relationship("MatchResult", back_populates="resume", cascade="all, delete-orphan")
