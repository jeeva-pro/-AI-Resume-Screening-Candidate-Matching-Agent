from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class ScreeningRequest(BaseModel):
    resume_ids: Optional[List[str]] = None
    force_reprocess: bool = False


class MatchUpdateRequest(BaseModel):
    is_shortlisted: Optional[bool] = None
    recruiter_notes: Optional[str] = Field(default=None, max_length=2000)


class MatchResultResponse(BaseModel):
    id: str
    screening_run_id: str
    job_id: str
    job_title: Optional[str] = None
    candidate_id: str
    candidate_name: str
    candidate_email: Optional[str] = None
    candidate_phone: Optional[str] = None
    candidate_title: Optional[str] = None
    candidate_experience_years: float = 0.0
    resume_id: str
    resume_filename: str
    drive_file_id: Optional[str] = None
    storage_provider: str = "local_vault"

    overall_score: float
    skill_score: float
    experience_score: float
    project_score: float
    education_score: float

    matching_skills: List[str]
    missing_skills: List[str]
    extra_relevant_skills: List[str]
    ai_analysis: Dict[str, Any]
    explanation: str
    analysis_mode: str

    rank: Optional[int] = None
    screening_status: str
    is_shortlisted: bool
    recruiter_notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class MatchingResultsListResponse(BaseModel):
    job_id: str
    job_title: str
    total: int
    page: int
    page_size: int
    average_score: float
    top_score: float
    items: List[MatchResultResponse]


class ScreeningRunResponse(BaseModel):
    id: str
    job_id: str
    job_title: Optional[str] = None
    status: str
    total_resumes: int
    processed_count: int
    failed_count: int
    skipped_duplicates: int
    average_score: float
    top_score: float
    model_name: str
    error_summary: Optional[str] = None
    started_at: datetime
    completed_at: Optional[datetime] = None
    created_at: datetime


class ScreeningHistoryListResponse(BaseModel):
    items: List[ScreeningRunResponse]
    total: int
    page: int
    page_size: int
