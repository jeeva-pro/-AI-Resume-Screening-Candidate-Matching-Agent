from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel


class ResumeResponse(BaseModel):
    id: str
    job_id: Optional[str] = None
    candidate_id: Optional[str] = None
    original_filename: str
    file_size_bytes: int
    mime_type: str
    file_hash: str
    storage_provider: str
    drive_file_id: Optional[str] = None
    drive_web_view_link: Optional[str] = None
    extraction_status: str
    extraction_error: Optional[str] = None
    page_count: int
    text_preview: Optional[str] = None
    candidate_name: Optional[str] = None
    candidate_email: Optional[str] = None
    job_title: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ResumeUploadItemResult(BaseModel):
    filename: str
    status: str  # uploaded, duplicate, invalid, failed
    resume: Optional[ResumeResponse] = None
    error: Optional[str] = None


class ResumeBulkUploadResponse(BaseModel):
    total_received: int
    uploaded_count: int
    duplicate_count: int
    failed_count: int
    results: List[ResumeUploadItemResult]


class ResumeListResponse(BaseModel):
    items: List[ResumeResponse]
    total: int
    page: int
    page_size: int
