from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel


class EducationEntry(BaseModel):
    degree: str = ""
    field_of_study: str = ""
    institution: str = ""
    graduation_year: Optional[str] = None
    gpa: Optional[str] = None


class ExperienceEntry(BaseModel):
    title: str = ""
    company: str = ""
    duration: str = ""
    years: float = 0.0
    highlights: List[str] = []


class ProjectEntry(BaseModel):
    name: str = ""
    description: str = ""
    technologies: List[str] = []
    impact: str = ""


class CandidateSummaryResponse(BaseModel):
    id: str
    full_name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    location: Optional[str] = None
    current_title: Optional[str] = None
    total_experience_years: float
    extracted_skills: List[str]
    education: List[Dict[str, Any]]
    projects_count: int = 0
    latest_score: Optional[float] = None
    latest_job_title: Optional[str] = None
    latest_resume_id: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class CandidateMatchSummary(BaseModel):
    match_id: str
    job_id: str
    job_title: str
    resume_id: str
    overall_score: float
    skill_score: float
    experience_score: float
    project_score: float
    education_score: float
    matching_skills: List[str]
    missing_skills: List[str]
    rank: Optional[int] = None
    is_shortlisted: bool
    screening_status: str
    explanation: str
    analysis_mode: str
    ai_analysis: Dict[str, Any]
    created_at: datetime


class CandidateResumeItem(BaseModel):
    id: str
    original_filename: str
    file_size_bytes: int
    storage_provider: str
    drive_file_id: Optional[str] = None
    drive_web_view_link: Optional[str] = None
    extraction_status: str
    page_count: int
    created_at: datetime

    model_config = {"from_attributes": True}


class CandidateDetailResponse(BaseModel):
    id: str
    full_name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    location: Optional[str] = None
    current_title: Optional[str] = None
    total_experience_years: float
    summary: Optional[str] = None
    extracted_skills: List[str]
    education: List[Dict[str, Any]]
    experience_history: List[Dict[str, Any]]
    projects: List[Dict[str, Any]]
    certifications: List[str]
    resumes: List[CandidateResumeItem]
    match_results: List[CandidateMatchSummary]
    created_at: datetime
    updated_at: datetime


class CandidateListResponse(BaseModel):
    items: List[CandidateSummaryResponse]
    total: int
    page: int
    page_size: int
