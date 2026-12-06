from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel


class TopCandidatePreview(BaseModel):
    match_id: str
    candidate_id: str
    candidate_name: str
    candidate_title: Optional[str] = None
    job_id: str
    job_title: str
    overall_score: float
    skill_score: float
    matching_skills: List[str]
    missing_skills: List[str]
    rank: Optional[int] = None
    resume_id: str


class RecentActivityItem(BaseModel):
    id: str
    action: str
    entity_type: str
    entity_id: Optional[str] = None
    description: str
    created_at: datetime

    model_config = {"from_attributes": True}


class ScoreBucket(BaseModel):
    bucket: str
    count: int


class JobAnalyticsPoint(BaseModel):
    job_title: str
    candidates_screened: int
    average_score: float
    top_score: float


class DashboardStatsResponse(BaseModel):
    total_jobs: int
    open_jobs: int
    total_resumes_uploaded: int
    candidates_screened: int
    average_matching_score: float
    shortlisted_count: int
    top_matching_candidates: List[TopCandidatePreview]
    recent_screening_activities: List[RecentActivityItem]
    score_distribution: List[ScoreBucket]
    job_performance_analytics: List[JobAnalyticsPoint]
