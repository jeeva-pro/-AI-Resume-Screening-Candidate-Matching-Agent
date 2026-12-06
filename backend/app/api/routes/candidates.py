from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import desc, func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models import Candidate, Job, MatchResult, Resume, User
from app.schemas.candidate import (
    CandidateDetailResponse,
    CandidateListResponse,
    CandidateMatchSummary,
    CandidateResumeItem,
    CandidateSummaryResponse,
)
from app.schemas.matching import MatchUpdateRequest

router = APIRouter(prefix="/api/candidates", tags=["Candidates"])


@router.get("/", response_model=CandidateListResponse)
def list_candidates(
    search: Optional[str] = Query(default=None),
    min_experience: Optional[float] = Query(default=None, ge=0),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    stmt = select(Candidate)
    if search:
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Candidate.full_name.ilike(pattern),
                Candidate.email.ilike(pattern),
                Candidate.current_title.ilike(pattern),
                Candidate.location.ilike(pattern),
            )
        )
    if min_experience is not None:
        stmt = stmt.where(Candidate.total_experience_years >= min_experience)

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    candidates = db.scalars(
        stmt.order_by(desc(Candidate.updated_at))
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    items = []
    for c in candidates:
        latest_match = db.execute(
            select(MatchResult, Job)
            .join(Job, MatchResult.job_id == Job.id)
            .where(MatchResult.candidate_id == c.id)
            .order_by(desc(MatchResult.overall_score))
            .limit(1)
        ).first()
        latest_resume = db.scalar(
            select(Resume).where(Resume.candidate_id == c.id).order_by(desc(Resume.created_at)).limit(1)
        )
        items.append(
            CandidateSummaryResponse(
                id=c.id,
                full_name=c.full_name,
                email=c.email,
                phone=c.phone,
                location=c.location,
                current_title=c.current_title,
                total_experience_years=c.total_experience_years,
                extracted_skills=c.extracted_skills or [],
                education=c.education or [],
                projects_count=len(c.projects or []),
                latest_score=round(latest_match[0].overall_score, 1) if latest_match else None,
                latest_job_title=latest_match[1].title if latest_match else None,
                latest_resume_id=latest_resume.id if latest_resume else None,
                created_at=c.created_at,
                updated_at=c.updated_at,
            )
        )

    return CandidateListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/{candidate_id}", response_model=CandidateDetailResponse)
def get_candidate(
    candidate_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    candidate = db.get(Candidate, candidate_id)
    if not candidate:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Candidate not found.")

    resumes = db.scalars(
        select(Resume).where(Resume.candidate_id == candidate.id).order_by(desc(Resume.created_at))
    ).all()

    match_rows = db.execute(
        select(MatchResult, Job)
        .join(Job, MatchResult.job_id == Job.id)
        .where(MatchResult.candidate_id == candidate.id)
        .order_by(desc(MatchResult.overall_score))
    ).all()

    return CandidateDetailResponse(
        id=candidate.id,
        full_name=candidate.full_name,
        email=candidate.email,
        phone=candidate.phone,
        location=candidate.location,
        current_title=candidate.current_title,
        total_experience_years=candidate.total_experience_years,
        summary=candidate.summary,
        extracted_skills=candidate.extracted_skills or [],
        education=candidate.education or [],
        experience_history=candidate.experience_history or [],
        projects=candidate.projects or [],
        certifications=candidate.certifications or [],
        resumes=[CandidateResumeItem.model_validate(r) for r in resumes],
        match_results=[
            CandidateMatchSummary(
                match_id=m.id,
                job_id=j.id,
                job_title=j.title,
                resume_id=m.resume_id,
                overall_score=round(m.overall_score, 1),
                skill_score=round(m.skill_score, 1),
                experience_score=round(m.experience_score, 1),
                project_score=round(m.project_score, 1),
                education_score=round(m.education_score, 1),
                matching_skills=m.matching_skills or [],
                missing_skills=m.missing_skills or [],
                rank=m.rank,
                is_shortlisted=m.is_shortlisted,
                screening_status=m.screening_status,
                explanation=m.explanation,
                analysis_mode=m.analysis_mode,
                ai_analysis=m.ai_analysis or {},
                created_at=m.created_at,
            )
            for m, j in match_rows
        ],
        created_at=candidate.created_at,
        updated_at=candidate.updated_at,
    )


@router.patch("/matches/{match_id}", status_code=status.HTTP_200_OK)
def update_match_decision(
    match_id: str,
    payload: MatchUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    match = db.get(MatchResult, match_id)
    if not match:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Match result not found.")

    if payload.is_shortlisted is not None:
        match.is_shortlisted = payload.is_shortlisted
    if payload.recruiter_notes is not None:
        match.recruiter_notes = payload.recruiter_notes

    db.commit()
    db.refresh(match)
    return {
        "id": match.id,
        "is_shortlisted": match.is_shortlisted,
        "recruiter_notes": match.recruiter_notes,
    }
