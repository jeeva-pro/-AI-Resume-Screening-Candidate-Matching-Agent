from fastapi import APIRouter, Depends
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models import ActivityLog, Candidate, Job, MatchResult, Resume, User
from app.schemas.dashboard import (
    DashboardStatsResponse,
    JobAnalyticsPoint,
    RecentActivityItem,
    ScoreBucket,
    TopCandidatePreview,
)

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/stats", response_model=DashboardStatsResponse)
def get_dashboard_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    total_jobs = db.scalar(select(func.count(Job.id))) or 0
    open_jobs = db.scalar(select(func.count(Job.id)).where(Job.status == "open")) or 0
    total_resumes = db.scalar(select(func.count(Resume.id))) or 0
    candidates_screened = db.scalar(
        select(func.count(MatchResult.id)).where(MatchResult.screening_status == "completed")
    ) or 0
    avg_score = db.scalar(
        select(func.avg(MatchResult.overall_score)).where(MatchResult.screening_status == "completed")
    ) or 0.0
    shortlisted_count = db.scalar(
        select(func.count(MatchResult.id)).where(MatchResult.is_shortlisted.is_(True))
    ) or 0

    top_rows = db.execute(
        select(MatchResult, Candidate, Job)
        .join(Candidate, MatchResult.candidate_id == Candidate.id)
        .join(Job, MatchResult.job_id == Job.id)
        .where(MatchResult.screening_status == "completed")
        .order_by(desc(MatchResult.overall_score))
        .limit(8)
    ).all()

    top_matching = [
        TopCandidatePreview(
            match_id=m.id,
            candidate_id=c.id,
            candidate_name=c.full_name,
            candidate_title=c.current_title,
            job_id=j.id,
            job_title=j.title,
            overall_score=round(m.overall_score, 1),
            skill_score=round(m.skill_score, 1),
            matching_skills=m.matching_skills or [],
            missing_skills=m.missing_skills or [],
            rank=m.rank,
            resume_id=m.resume_id,
        )
        for m, c, j in top_rows
    ]

    activities = db.scalars(
        select(ActivityLog).order_by(desc(ActivityLog.created_at)).limit(10)
    ).all()

    all_scores = db.scalars(
        select(MatchResult.overall_score).where(MatchResult.screening_status == "completed")
    ).all()

    buckets = [
        ("90-100%", lambda s: s >= 90),
        ("75-89%", lambda s: 75 <= s < 90),
        ("60-74%", lambda s: 60 <= s < 75),
        ("40-59%", lambda s: 40 <= s < 60),
        ("0-39%", lambda s: s < 40),
    ]
    score_distribution = [
        ScoreBucket(bucket=label, count=sum(1 for s in all_scores if pred(s)))
        for label, pred in buckets
    ]

    jobs_list = db.scalars(select(Job).order_by(desc(Job.created_at)).limit(6)).all()
    job_analytics = []
    for job in jobs_list:
        job_scores = db.scalars(
            select(MatchResult.overall_score).where(
                MatchResult.job_id == job.id,
                MatchResult.screening_status == "completed",
            )
        ).all()
        job_analytics.append(
            JobAnalyticsPoint(
                job_title=job.title[:28] + ("..." if len(job.title) > 28 else ""),
                candidates_screened=len(job_scores),
                average_score=round(sum(job_scores) / len(job_scores), 1) if job_scores else 0.0,
                top_score=round(max(job_scores), 1) if job_scores else 0.0,
            )
        )

    return DashboardStatsResponse(
        total_jobs=total_jobs,
        open_jobs=open_jobs,
        total_resumes_uploaded=total_resumes,
        candidates_screened=candidates_screened,
        average_matching_score=round(float(avg_score), 1),
        shortlisted_count=shortlisted_count,
        top_matching_candidates=top_matching,
        recent_screening_activities=[RecentActivityItem.model_validate(a) for a in activities],
        score_distribution=score_distribution,
        job_performance_analytics=job_analytics,
    )
