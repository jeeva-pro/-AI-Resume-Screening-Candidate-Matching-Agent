from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models import Job, ScreeningRun, User
from app.schemas.matching import ScreeningHistoryListResponse, ScreeningRunResponse

router = APIRouter(prefix="/api/screening", tags=["Screening History"])


@router.get("/history", response_model=ScreeningHistoryListResponse)
def get_screening_history(
    job_id: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    stmt = select(ScreeningRun, Job).join(Job, ScreeningRun.job_id == Job.id)
    if job_id:
        stmt = stmt.where(ScreeningRun.job_id == job_id)
    if status_filter and status_filter != "all":
        stmt = stmt.where(ScreeningRun.status == status_filter)

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.execute(
        stmt.order_by(desc(ScreeningRun.created_at))
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    items = [
        ScreeningRunResponse(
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
        for run, job in rows
    ]

    return ScreeningHistoryListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
    )
