from datetime import datetime
from typing import Dict, List, Optional

from pydantic import BaseModel, Field, field_validator, model_validator


class ScoringWeights(BaseModel):
    skills: float = Field(default=0.50, ge=0.0, le=1.0)
    experience: float = Field(default=0.20, ge=0.0, le=1.0)
    projects: float = Field(default=0.20, ge=0.0, le=1.0)
    education: float = Field(default=0.10, ge=0.0, le=1.0)

    @model_validator(mode="after")
    def check_sum(self) -> "ScoringWeights":
        total = round(self.skills + self.experience + self.projects + self.education, 4)
        if abs(total - 1.0) > 0.01:
            raise ValueError("Scoring weights (skills + experience + projects + education) must sum to 1.0")
        return self


class JobCreate(BaseModel):
    title: str = Field(min_length=2, max_length=255)
    department: str = Field(default="Engineering", max_length=120)
    location: str = Field(default="Remote / Hybrid", max_length=150)
    employment_type: str = Field(default="Full-time", max_length=60)
    description: str = Field(min_length=20)
    required_skills: List[str] = Field(min_length=1)
    preferred_skills: List[str] = Field(default_factory=list)
    min_experience_years: float = Field(default=0.0, ge=0.0, le=50.0)
    qualification: str = Field(default="Bachelor's Degree in Computer Science or related field", max_length=255)
    scoring_weights: ScoringWeights = Field(default_factory=ScoringWeights)
    status: str = Field(default="open")

    @field_validator("required_skills", "preferred_skills", mode="before")
    @classmethod
    def clean_skills(cls, value: List[str]) -> List[str]:
        if not isinstance(value, list):
            return []
        cleaned = []
        seen = set()
        for item in value:
            s = str(item).strip()
            if s and s.lower() not in seen:
                seen.add(s.lower())
                cleaned.append(s)
        return cleaned

    @field_validator("status")
    @classmethod
    def validate_status(cls, value: str) -> str:
        allowed = {"open", "closed", "draft", "paused"}
        if value not in allowed:
            raise ValueError(f"Status must be one of {sorted(allowed)}")
        return value


class JobUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=255)
    department: Optional[str] = Field(default=None, max_length=120)
    location: Optional[str] = Field(default=None, max_length=150)
    employment_type: Optional[str] = Field(default=None, max_length=60)
    description: Optional[str] = Field(default=None, min_length=20)
    required_skills: Optional[List[str]] = None
    preferred_skills: Optional[List[str]] = None
    min_experience_years: Optional[float] = Field(default=None, ge=0.0, le=50.0)
    qualification: Optional[str] = Field(default=None, max_length=255)
    scoring_weights: Optional[ScoringWeights] = None
    status: Optional[str] = None


class JobResponse(BaseModel):
    id: str
    title: str
    department: str
    location: str
    employment_type: str
    description: str
    required_skills: List[str]
    preferred_skills: List[str]
    min_experience_years: float
    qualification: str
    scoring_weights: Dict[str, float]
    status: str
    created_by: str
    resumes_count: int = 0
    screened_count: int = 0
    avg_score: float = 0.0
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class JobListResponse(BaseModel):
    items: List[JobResponse]
    total: int
    page: int
    page_size: int
