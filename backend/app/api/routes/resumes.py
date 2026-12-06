import re
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import Response
from sqlalchemy import desc, func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.database import get_db
from app.models import ActivityLog, Candidate, Job, Resume, User
from app.schemas.resume import (
    ResumeBulkUploadResponse,
    ResumeListResponse,
    ResumeResponse,
    ResumeUploadItemResult,
)
from app.services.drive_service import drive_storage_service
from app.services.pdf_service import compute_sha256, extract_text_from_pdf, validate_pdf_file

router = APIRouter(prefix="/api/resumes", tags=["Resumes"])
settings = get_settings()


def _to_resume_response(db: Session, resume: Resume) -> ResumeResponse:
    cand = db.get(Candidate, resume.candidate_id) if resume.candidate_id else None
    job = db.get(Job, resume.job_id) if resume.job_id else None
    preview = (resume.extracted_text[:280] + "...") if resume.extracted_text and len(resume.extracted_text) > 280 else resume.extracted_text
    return ResumeResponse(
        id=resume.id,
        job_id=resume.job_id,
        candidate_id=resume.candidate_id,
        original_filename=resume.original_filename,
        file_size_bytes=resume.file_size_bytes,
        mime_type=resume.mime_type,
        file_hash=resume.file_hash,
        storage_provider=resume.storage_provider,
        drive_file_id=resume.drive_file_id,
        drive_web_view_link=resume.drive_web_view_link,
        extraction_status=resume.extraction_status,
        extraction_error=resume.extraction_error,
        page_count=resume.page_count,
        text_preview=preview,
        candidate_name=cand.full_name if cand else None,
        candidate_email=cand.email if cand else None,
        job_title=job.title if job else None,
        created_at=resume.created_at,
        updated_at=resume.updated_at,
    )


def _quick_candidate_from_text(db: Session, text: str, filename: str) -> Candidate:
    """Creates/links an initial Candidate record immediately on resume upload from extracted text."""
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    email_match = re.search(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", text)
    phone_match = re.search(r"(\+?\d[\d\s\-()]{8,16}\d)", text)

    email = email_match.group(0).lower().strip() if email_match else None
    if email:
        existing = db.scalar(select(Candidate).where(Candidate.email == email))
        if existing:
            return existing

    full_name = filename.rsplit(".", 1)[0].replace("_", " ").replace("-", " ").title()
    for line in lines[:4]:
        if "@" not in line and not re.search(r"\d{4,}", line) and 2 <= len(line.split()) <= 5:
            full_name = line
            break

    cand = Candidate(
        full_name=full_name,
        email=email,
        phone=phone_match.group(0).strip() if phone_match else None,
        current_title="Uploaded Applicant (Pending AI Analysis)",
        total_experience_years=0.0,
        extracted_skills=[],
        education=[],
        experience_history=[],
        projects=[],
        certifications=[],
    )
    db.add(cand)
    db.flush()
    return cand


@router.post("/upload", response_model=ResumeBulkUploadResponse, status_code=status.HTTP_201_CREATED)
async def upload_resumes(
    files: List[UploadFile] = File(...),
    job_id: Optional[str] = Form(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not files:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No PDF files provided.")

    if len(files) > settings.MAX_FILES_PER_UPLOAD:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Maximum {settings.MAX_FILES_PER_UPLOAD} files allowed per upload request.",
        )

    if job_id:
        job = db.get(Job, job_id)
        if not job:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Target job not found.")

    results: List[ResumeUploadItemResult] = []
    uploaded_count = 0
    duplicate_count = 0
    failed_count = 0

    for file in files:
        filename = file.filename or "resume.pdf"
        raw_bytes = await file.read()

        validation_err = validate_pdf_file(filename, file.content_type, raw_bytes)
        if validation_err:
            failed_count += 1
            results.append(ResumeUploadItemResult(filename=filename, status="invalid", error=validation_err))
            continue

        file_hash = compute_sha256(raw_bytes)
        # Prevent duplicate upload for the same job (or globally if unassigned)
        dup_query = select(Resume).where(Resume.file_hash == file_hash)
        if job_id:
            dup_query = dup_query.where(Resume.job_id == job_id)
        existing_dup = db.scalar(dup_query)
        if existing_dup:
            duplicate_count += 1
            results.append(
                ResumeUploadItemResult(
                    filename=filename,
                    status="duplicate",
                    resume=_to_resume_response(db, existing_dup),
                    error="Duplicate resume file already uploaded for this job.",
                )
            )
            continue

        # Store in Google Drive (or private local vault fallback)
        artifact = drive_storage_service.upload_pdf(filename, raw_bytes, file_hash)

        # Extract text via PyMuPDF
        extraction = extract_text_from_pdf(raw_bytes)
        candidate_id: Optional[str] = None
        if extraction.success and extraction.text:
            cand = _quick_candidate_from_text(db, extraction.text, filename)
            candidate_id = cand.id

        resume = Resume(
            job_id=job_id,
            candidate_id=candidate_id,
            uploaded_by=current_user.id,
            original_filename=filename,
            file_size_bytes=len(raw_bytes),
            mime_type="application/pdf",
            file_hash=file_hash,
            storage_provider=artifact.storage_provider,
            drive_file_id=artifact.drive_file_id,
            drive_web_view_link=artifact.drive_web_view_link,
            local_file_path=artifact.local_file_path,
            extraction_status=extraction.status,
            extraction_error=extraction.error,
            extracted_text=extraction.text if extraction.success else None,
            page_count=extraction.page_count,
        )
        db.add(resume)
        db.flush()

        if extraction.success:
            uploaded_count += 1
            results.append(
                ResumeUploadItemResult(
                    filename=filename,
                    status="uploaded",
                    resume=_to_resume_response(db, resume),
                )
            )
        else:
            failed_count += 1
            results.append(
                ResumeUploadItemResult(
                    filename=filename,
                    status="failed",
                    resume=_to_resume_response(db, resume),
                    error=extraction.error,
                )
            )

    if uploaded_count > 0:
        db.add(
            ActivityLog(
                user_id=current_user.id,
                action="resumes_uploaded",
                entity_type="resume",
                entity_id=job_id,
                description=f"Uploaded and parsed {uploaded_count} resume PDF(s)"
                + (f" ({duplicate_count} duplicate(s) skipped)" if duplicate_count else ""),
            )
        )

    db.commit()
    return ResumeBulkUploadResponse(
        total_received=len(files),
        uploaded_count=uploaded_count,
        duplicate_count=duplicate_count,
        failed_count=failed_count,
        results=results,
    )


@router.get("/", response_model=ResumeListResponse)
def list_resumes(
    job_id: Optional[str] = Query(default=None),
    extraction_status: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    stmt = select(Resume)
    if job_id:
        stmt = stmt.where(Resume.job_id == job_id)
    if extraction_status and extraction_status != "all":
        stmt = stmt.where(Resume.extraction_status == extraction_status)
    if search:
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Resume.original_filename.ilike(pattern),
                Resume.extracted_text.ilike(pattern),
            )
        )

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    resumes = db.scalars(
        stmt.order_by(desc(Resume.created_at))
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return ResumeListResponse(
        items=[_to_resume_response(db, r) for r in resumes],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/{resume_id}/download")
def download_resume(
    resume_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    resume = db.get(Resume, resume_id)
    if not resume:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resume not found.")

    pdf_bytes = drive_storage_service.download_pdf(
        drive_file_id=resume.drive_file_id,
        local_file_path=resume.local_file_path,
    )
    if not pdf_bytes:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Resume PDF file could not be retrieved from storage.",
        )

    safe_filename = resume.original_filename.replace('"', "")
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{safe_filename}"'},
    )
