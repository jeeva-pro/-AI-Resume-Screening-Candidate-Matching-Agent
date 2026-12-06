from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import desc, func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models import Candidate, Job, MatchResult, Resume, User
from app.schemas.matching import (
    MatchingResultsListResponse,
    MatchResultResponse,
    ScreeningRequest,
    ScreeningRunResponse,
)
from app.services.screening_service import run_screening_for_job

router = APIRouter(prefix="/api/matching", tags=["Matching & Ranking"])


def _build_match_response(
    match: MatchResult,
    cand: Candidate,
    resume: Resume,
    job: Job,
) -> MatchResultResponse:
    return MatchResultResponse(
        id=match.id,
        screening_run_id=match.screening_run_id,
        job_id=match.job_id,
        job_title=job.title,
        candidate_id=cand.id,
        candidate_name=cand.full_name,
        candidate_email=cand.email,
        candidate_phone=cand.phone,
        candidate_title=cand.current_title,
        candidate_experience_years=cand.total_experience_years,
        resume_id=resume.id,
        resume_filename=resume.original_filename,
        drive_file_id=resume.drive_file_id,
        storage_provider=resume.storage_provider,
        overall_score=round(match.overall_score, 1),
        skill_score=round(match.skill_score, 1),
        experience_score=round(match.experience_score, 1),
        project_score=round(match.project_score, 1),
        education_score=round(match.education_score, 1),
        matching_skills=match.matching_skills or [],
        missing_skills=match.missing_skills or [],
        extra_relevant_skills=match.extra_relevant_skills or [],
        ai_analysis=match.ai_analysis or {},
        explanation=match.explanation,
        analysis_mode=match.analysis_mode,
        rank=match.rank,
        screening_status=match.screening_status,
        is_shortlisted=match.is_shortlisted,
        recruiter_notes=match.recruiter_notes,
        created_at=match.created_at,
        updated_at=match.updated_at,
    )


@router.post("/{job_id}", response_model=ScreeningRunResponse, status_code=status.HTTP_200_OK)
def trigger_matching(
    job_id: str,
    payload: Optional[ScreeningRequest] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    job = db.get(Job, job_id)
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found.")

    req = payload or ScreeningRequest()
    run = run_screening_for_job(
        db=db,
        job=job,
        triggered_by_user_id=current_user.id,
        resume_ids=req.resume_ids,
        force_reprocess=req.force_reprocess,
    )
    return ScreeningRunResponse(
        id=run.id,
        job_id=run.job_id,
        job_title=job.title,
        status=run.status,
        total_resumes=run.total_resumes,
        processed_count=run.processed_count,
        failed_count=run.failed_count,
        skipped_duplicates=run.skipped_duplicates,
        average_score=round(run.average_score, 1),
        top_score=round(run.top_score, 1),
        model_name=run.model_name,
        error_summary=run.error_summary,
        started_at=run.started_at,
        completed_at=run.completed_at,
        created_at=run.created_at,
    )


@router.get("/{job_id}/results", response_model=MatchingResultsListResponse)
def get_matching_results(
    job_id: str,
    search: Optional[str] = Query(default=None),
    min_score: Optional[float] = Query(default=None, ge=0, le=100),
    shortlisted_only: bool = Query(default=False),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    job = db.get(Job, job_id)
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found.")

    stmt = (
        select(MatchResult, Candidate, Resume)
        .join(Candidate, MatchResult.candidate_id == Candidate.id)
        .join(Resume, MatchResult.resume_id == Resume.id)
        .where(MatchResult.job_id == job_id)
    )

    if search:
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Candidate.full_name.ilike(pattern),
                Candidate.email.ilike(pattern),
                Candidate.current_title.ilike(pattern),
                Resume.original_filename.ilike(pattern),
            )
        )
    if min_score is not None:
        stmt = stmt.where(MatchResult.overall_score >= min_score)
    if shortlisted_only:
        stmt = stmt.where(MatchResult.is_shortlisted.is_(True))

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.execute(
        stmt.order_by(desc(MatchResult.overall_score), desc(MatchResult.skill_score))
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    avg_score = (
        db.scalar(select(func.avg(MatchResult.overall_score)).where(MatchResult.job_id == job_id))
        or 0.0
    )
    top_score = (
        db.scalar(select(func.max(MatchResult.overall_score)).where(MatchResult.job_id == job_id))
        or 0.0
    )

    return MatchingResultsListResponse(
        job_id=job.id,
        job_title=job.title,
        total=total,
        page=page,
        page_size=page_size,
        average_score=round(float(avg_score), 1),
        top_score=round(float(top_score), 1),
        items=[_build_match_response(m, c, r, job) for m, c, r in rows],
    )


@router.get("/{job_id}/top-candidates", response_model=MatchingResultsListResponse)
def get_top_candidates(
    job_id: str,
    limit: int = Query(default=50, ge=1, le=50),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    job = db.get(Job, job_id)
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found.")

    rows = db.execute(
        select(MatchResult, Candidate, Resume)
        .join(Candidate, MatchResult.candidate_id == Candidate.id)
        .join(Resume, MatchResult.resume_id == Resume.id)
        .where(MatchResult.job_id == job_id, MatchResult.screening_status == "completed")
        .order_by(desc(MatchResult.overall_score), desc(MatchResult.skill_score))
        .limit(limit)
    ).all()

    scores = [m.overall_score for m, _, _ in rows]
    return MatchingResultsListResponse(
        job_id=job.id,
        job_title=job.title,
        total=len(rows),
        page=1,
        page_size=limit,
        average_score=round(sum(scores) / len(scores), 1) if scores else 0.0,
        top_score=round(max(scores), 1) if scores else 0.0,
        items=[_build_match_response(m, c, r, job) for m, c, r in rows],
    )


@router.get("/analysis/{match_id}", response_model=MatchResultResponse)
def get_match_analysis_detail(
    match_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    row = db.execute(
        select(MatchResult, Candidate, Resume, Job)
        .join(Candidate, MatchResult.candidate_id == Candidate.id)
        .join(Resume, MatchResult.resume_id == Resume.id)
        .join(Job, MatchResult.job_id == Job.id)
        .where(MatchResult.id == match_id)
    ).first()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Match analysis record not found.")

    m, c, r, j = row
    return _build_match_response(m, c, r, j)
