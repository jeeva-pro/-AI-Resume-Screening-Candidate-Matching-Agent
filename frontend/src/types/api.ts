export interface ScoringWeights {
  skills: number;
  experience: number;
  projects: number;
  education: number;
}

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: string;
  company_name: string;
  is_active: boolean;
  settings_json: {
    default_weights?: ScoringWeights;
    min_shortlist_score?: number;
    auto_screen_on_upload?: boolean;
    email_notifications?: boolean;
  };
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface IntegrationStatus {
  gemini_configured: boolean;
  gemini_model: string;
  google_drive_enabled: boolean;
  google_drive_configured: boolean;
  google_drive_folder_id: string | null;
  google_drive_folder_name: string;
  database_dialect: string;
}

export interface Job {
  id: string;
  title: string;
  department: string;
  location: string;
  employment_type: string;
  description: string;
  required_skills: string[];
  preferred_skills: string[];
  min_experience_years: number;
  qualification: string;
  scoring_weights: ScoringWeights;
  status: string;
  created_by: string;
  resumes_count: number;
  screened_count: number;
  avg_score: number;
  created_at: string;
  updated_at: string;
}

export interface JobListResponse {
  items: Job[];
  total: number;
  page: number;
  page_size: number;
}

export interface ResumeItem {
  id: string;
  job_id: string | null;
  candidate_id: string | null;
  original_filename: string;
  file_size_bytes: number;
  mime_type: string;
  file_hash: string;
  storage_provider: string;
  drive_file_id: string | null;
  drive_web_view_link: string | null;
  extraction_status: string;
  extraction_error: string | null;
  page_count: number;
  text_preview: string | null;
  candidate_name: string | null;
  candidate_email: string | null;
  job_title: string | null;
  created_at: string;
  updated_at: string;
}

export interface ResumeUploadItemResult {
  filename: string;
  status: "uploaded" | "duplicate" | "invalid" | "failed";
  resume: ResumeItem | null;
  error: string | null;
}

export interface ResumeBulkUploadResponse {
  total_received: number;
  uploaded_count: number;
  duplicate_count: number;
  failed_count: number;
  results: ResumeUploadItemResult[];
}

export interface ResumeListResponse {
  items: ResumeItem[];
  total: number;
  page: number;
  page_size: number;
}

export interface MatchResult {
  id: string;
  screening_run_id: string;
  job_id: string;
  job_title: string | null;
  candidate_id: string;
  candidate_name: string;
  candidate_email: string | null;
  candidate_phone: string | null;
  candidate_title: string | null;
  candidate_experience_years: number;
  resume_id: string;
  resume_filename: string;
  drive_file_id: string | null;
  storage_provider: string;
  overall_score: number;
  skill_score: number;
  experience_score: number;
  project_score: number;
  education_score: number;
  matching_skills: string[];
  missing_skills: string[];
  extra_relevant_skills: string[];
  ai_analysis: Record<string, any>;
  explanation: string;
  analysis_mode: string;
  rank: number | null;
  screening_status: string;
  is_shortlisted: boolean;
  recruiter_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface MatchingResultsListResponse {
  job_id: string;
  job_title: string;
  total: number;
  page: number;
  page_size: number;
  average_score: number;
  top_score: number;
  items: MatchResult[];
}

export interface ScreeningRun {
  id: string;
  job_id: string;
  job_title: string | null;
  status: string;
  total_resumes: number;
  processed_count: number;
  failed_count: number;
  skipped_duplicates: number;
  average_score: number;
  top_score: number;
  model_name: string;
  error_summary: string | null;
  started_at: string;
  completed_at: string | null;
  created_at: string;
}

export interface ScreeningHistoryListResponse {
  items: ScreeningRun[];
  total: number;
  page: number;
  page_size: number;
}

export interface CandidateSummary {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  location: string | null;
  current_title: string | null;
  total_experience_years: number;
  extracted_skills: string[];
  education: Array<Record<string, any>>;
  projects_count: number;
  latest_score: number | null;
  latest_job_title: string | null;
  latest_resume_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface CandidateListResponse {
  items: CandidateSummary[];
  total: number;
  page: number;
  page_size: number;
}

export interface CandidateDetail {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  location: string | null;
  current_title: string | null;
  total_experience_years: number;
  summary: string | null;
  extracted_skills: string[];
  education: Array<Record<string, any>>;
  experience_history: Array<Record<string, any>>;
  projects: Array<Record<string, any>>;
  certifications: string[];
  resumes: Array<{
    id: string;
    original_filename: string;
    file_size_bytes: number;
    storage_provider: string;
    drive_file_id: string | null;
    drive_web_view_link: string | null;
    extraction_status: string;
    page_count: number;
    created_at: string;
  }>;
  match_results: Array<{
    match_id: string;
    job_id: string;
    job_title: string;
    resume_id: string;
    overall_score: number;
    skill_score: number;
    experience_score: number;
    project_score: number;
    education_score: number;
    matching_skills: string[];
    missing_skills: string[];
    rank: number | null;
    is_shortlisted: boolean;
    screening_status: string;
    explanation: string;
    analysis_mode: string;
    ai_analysis: Record<string, any>;
    created_at: string;
  }>;
  created_at: string;
  updated_at: string;
}

export interface DashboardStats {
  total_jobs: number;
  open_jobs: number;
  total_resumes_uploaded: number;
  candidates_screened: number;
  average_matching_score: number;
  shortlisted_count: number;
  top_matching_candidates: Array<{
    match_id: string;
    candidate_id: string;
    candidate_name: string;
    candidate_title: string | null;
    job_id: string;
    job_title: string;
    overall_score: number;
    skill_score: number;
    matching_skills: string[];
    missing_skills: string[];
    rank: number | null;
    resume_id: string;
  }>;
  recent_screening_activities: Array<{
    id: string;
    action: string;
    entity_type: string;
    entity_id: string | null;
    description: string;
    created_at: string;
  }>;
  score_distribution: Array<{ bucket: string; count: number }>;
  job_performance_analytics: Array<{
    job_title: string;
    candidates_screened: number;
    average_score: number;
    top_score: number;
  }>;
}
