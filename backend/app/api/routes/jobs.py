from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import desc, func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models import ActivityLog, Job, MatchResult, Resume, User
from app.schemas.job import JobCreate, JobListResponse, JobResponse, JobUpdate

router = APIRouter(prefix="/api/jobs", tags=["Jobs"])


def _enrich_job(db: Session, job: Job) -> JobResponse:
    resumes_count = db.scalar(select(func.count(Resume.id)).where(Resume.job_id == job.id)) or 0
    screened_count = (
        db.scalar(
            select(func.count(MatchResult.id)).where(
                MatchResult.job_id == job.id,
                MatchResult.screening_status == "completed",
            )
        )
        or 0
    )
    avg_score = (
        db.scalar(
            select(func.avg(MatchResult.overall_score)).where(
                MatchResult.job_id == job.id,
                MatchResult.screening_status == "completed",
            )
        )
        or 0.0
    )
    return JobResponse(
        id=job.id,
        title=job.title,
        department=job.department,
        location=job.location,
        employment_type=job.employment_type,
        description=job.description,
        required_skills=job.required_skills or [],
        preferred_skills=job.preferred_skills or [],
        min_experience_years=job.min_experience_years,
        qualification=job.qualification,
        scoring_weights=job.scoring_weights or {"skills": 0.5, "experience": 0.2, "projects": 0.2, "education": 0.1},
        status=job.status,
        created_by=job.created_by,
        resumes_count=resumes_count,
        screened_count=screened_count,
        avg_score=round(float(avg_score), 1),
        created_at=job.created_at,
        updated_at=job.updated_at,
    )


@router.post("/", response_model=JobResponse, status_code=status.HTTP_201_CREATED)
def create_job(
    payload: JobCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    job = Job(
        title=payload.title.strip(),
        department=payload.department.strip(),
        location=payload.location.strip(),
        employment_type=payload.employment_type.strip(),
        description=payload.description.strip(),
        required_skills=payload.required_skills,
        preferred_skills=payload.preferred_skills,
        min_experience_years=payload.min_experience_years,
        qualification=payload.qualification.strip(),
        scoring_weights=payload.scoring_weights.model_dump(),
        status=payload.status,
        created_by=current_user.id,
    )
    db.add(job)
    db.flush()

    db.add(
        ActivityLog(
            user_id=current_user.id,
            action="job_created",
            entity_type="job",
            entity_id=job.id,
            description=f"Created job requisition '{job.title}' ({len(job.required_skills)} required skills)",
        )
    )
    db.commit()
    db.refresh(job)
    return _enrich_job(db, job)


@router.get("/", response_model=JobListResponse)
def list_jobs(
    search: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    stmt = select(Job)
    if search:
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Job.title.ilike(pattern),
                Job.department.ilike(pattern),
                Job.location.ilike(pattern),
            )
        )
    if status_filter and status_filter != "all":
        stmt = stmt.where(Job.status == status_filter)

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    jobs = db.scalars(
        stmt.order_by(desc(Job.created_at))
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return JobListResponse(
        items=[_enrich_job(db, j) for j in jobs],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/{job_id}", response_model=JobResponse)
def get_job(
    job_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    job = db.get(Job, job_id)
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found.")
    return _enrich_job(db, job)


@router.patch("/{job_id}", response_model=JobResponse)
def update_job(
    job_id: str,
    payload: JobUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    job = db.get(Job, job_id)
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found.")

    update_data = payload.model_dump(exclude_unset=True)
    if "scoring_weights" in update_data and update_data["scoring_weights"] is not None:
        update_data["scoring_weights"] = payload.scoring_weights.model_dump()

    for field, value in update_data.items():
        setattr(job, field, value)

    db.commit()
    db.refresh(job)
    return _enrich_job(db, job)


@router.delete("/{job_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_job(
    job_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    job = db.get(Job, job_id)
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found.")
    db.delete(job)
    db.commit()
    return None
