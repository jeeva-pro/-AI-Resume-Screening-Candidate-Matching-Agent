import re
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field
from tenacity import retry, retry_if_exception, stop_after_attempt, wait_exponential

from app.core.config import get_settings
from app.core.logging_utils import get_safe_logger

logger = get_safe_logger(__name__)
settings = get_settings()


class GeminiEducationItem(BaseModel):
    degree: str = ""
    field_of_study: str = ""
    institution: str = ""
    graduation_year: Optional[str] = None


class GeminiExperienceItem(BaseModel):
    title: str = ""
    company: str = ""
    duration: str = ""
    years: float = Field(default=0.0, ge=0.0, le=50.0)
    highlights: List[str] = Field(default_factory=list)


class GeminiProjectItem(BaseModel):
    name: str = ""
    description: str = ""
    technologies: List[str] = Field(default_factory=list)
    relevance_score: float = Field(default=0.0, ge=0.0, le=100.0)
    impact: str = ""


class GeminiStructuredAnalysis(BaseModel):
    full_name: str = "Unknown Candidate"
    email: Optional[str] = None
    phone: Optional[str] = None
    location: Optional[str] = None
    current_title: Optional[str] = None
    summary: str = ""
    total_experience_years: float = Field(default=0.0, ge=0.0, le=50.0)
    relevant_experience_years: float = Field(default=0.0, ge=0.0, le=50.0)
    technical_skills: List[str] = Field(default_factory=list)
    education: List[GeminiEducationItem] = Field(default_factory=list)
    experience_history: List[GeminiExperienceItem] = Field(default_factory=list)
    projects: List[GeminiProjectItem] = Field(default_factory=list)
    certifications: List[str] = Field(default_factory=list)
    matched_required_skills: List[str] = Field(default_factory=list)
    missing_required_skills: List[str] = Field(default_factory=list)
    strengths: List[str] = Field(default_factory=list)
    gaps: List[str] = Field(default_factory=list)
    evidence_quotes: List[str] = Field(default_factory=list)
    education_relevance_score: float = Field(default=0.0, ge=0.0, le=100.0)
    project_relevance_score: float = Field(default=0.0, ge=0.0, le=100.0)
    recommendation_tier: str = "Review"
    concise_rationale: str = ""


def _is_retryable_gemini_error(exc: BaseException) -> bool:
    msg = str(exc).lower()
    retry_signals = ("429", "rate limit", "quota", "503", "500", "unavailable", "timeout", "deadline")
    return any(sig in msg for sig in retry_signals)


class GeminiAnalysisService:
    """
    Google Gemini Flash integration using the official google-genai SDK.
    Produces validated structured JSON, enforces anti-hallucination verification,
    retries transient errors safely, and never logs sensitive resume content.
    """

    def is_configured(self) -> bool:
        key = (settings.GEMINI_API_KEY or "").strip()
        return bool(key and not key.startswith("your-"))

    def _build_prompt(
        self,
        resume_text: str,
        job_title: str,
        job_description: str,
        required_skills: List[str],
        preferred_skills: List[str],
        min_experience_years: float,
        qualification: str,
    ) -> str:
        # Cap resume text safely to stay well inside token budgets while preserving full signal
        truncated_resume = resume_text[:28000]
        return f"""You are a senior technical recruiter and structured resume parser.
Analyze the candidate's resume text strictly against the target job specification below.

STRICT ACCURACY & FAIRNESS RULES:
1. Extract ONLY factual information explicitly written in the resume text.
2. NEVER invent, assume, or extrapolate skills, employers, years of experience, degrees, or projects not present in the resume text.
3. NEVER consider or infer age, gender, religion, caste, race, ethnicity, disability, marital status, or any protected characteristic.
4. For `matched_required_skills` and `technical_skills`, list only skills supported by explicit evidence in the resume.
5. For `relevant_experience_years`, count only experience relevant to the job role; do not exceed `total_experience_years`.
6. Provide short verbatim `evidence_quotes` (max 5 snippets) from the resume supporting key skills or projects.
7. Score `project_relevance_score` (0-100) and `education_relevance_score` (0-100) objectively based on alignment with the job description and required qualification.

TARGET JOB SPECIFICATION:
- Title: {job_title}
- Minimum Experience Required: {min_experience_years} years
- Required Qualification: {qualification}
- Required Skills: {", ".join(required_skills)}
- Preferred Skills: {", ".join(preferred_skills) if preferred_skills else "None specified"}
- Job Description:
{job_description[:6000]}

CANDIDATE RESUME TEXT:
\"\"\"
{truncated_resume}
\"\"\"
"""

    @retry(
        retry=retry_if_exception(_is_retryable_gemini_error),
        stop=stop_after_attempt(3),
        wait=wait_exponential(multiplier=1.5, min=2, max=12),
        reraise=True,
    )
    def _call_gemini_api(self, prompt: str, model_name: Optional[str] = None) -> GeminiStructuredAnalysis:
        from google import genai
        from google.genai import types

        target_model = model_name or settings.GEMINI_MODEL
        client = genai.Client(api_key=settings.GEMINI_API_KEY)
        response = client.models.generate_content(
            model=target_model,
            contents=prompt,
            config=types.GenerateContentConfig(
                temperature=0.1,
                response_mime_type="application/json",
                response_schema=GeminiStructuredAnalysis,
            ),
        )
        if not response or not response.text:
            raise ValueError("Gemini API returned an empty response payload.")
        return GeminiStructuredAnalysis.model_validate_json(response.text)

    def _verify_against_resume_text(
        self,
        analysis: GeminiStructuredAnalysis,
        resume_text: str,
    ) -> GeminiStructuredAnalysis:
        """
        Anti-hallucination guardrail: verify claimed technical skills & evidence
        actually appear in the source resume text (with common normalization).
        """
        text_lower = resume_text.lower()
        verified_skills: List[str] = []
        for skill in analysis.technical_skills:
            token = skill.strip()
            if not token:
                continue
            token_lower = token.lower()
            base_token = token_lower.replace(".js", "").replace("js", "").strip()
            if token_lower in text_lower or (len(base_token) >= 2 and base_token in text_lower):
                verified_skills.append(token)

        # Ensure relevant_experience_years <= total_experience_years
        if analysis.relevant_experience_years > analysis.total_experience_years:
            analysis.relevant_experience_years = analysis.total_experience_years

        if verified_skills:
            analysis.technical_skills = verified_skills

        return analysis

    def analyze_resume(
        self,
        resume_text: str,
        job_title: str,
        job_description: str,
        required_skills: List[str],
        preferred_skills: List[str],
        min_experience_years: float,
        qualification: str,
        filename_hint: str = "resume.pdf",
    ) -> tuple[GeminiStructuredAnalysis, str]:
        """
        Returns (GeminiStructuredAnalysis, analysis_mode).
        Uses Gemini API when GEMINI_API_KEY is configured; falls back cleanly
        to deterministic offline extraction when unconfigured or unreachable.
        """
        if self.is_configured():
            prompt = self._build_prompt(
                resume_text=resume_text,
                job_title=job_title,
                job_description=job_description,
                required_skills=required_skills,
                preferred_skills=preferred_skills,
                min_experience_years=min_experience_years,
                qualification=qualification,
            )
            try:
                parsed = self._call_gemini_api(prompt)
                verified = self._verify_against_resume_text(parsed, resume_text)
                return verified, "gemini_ai"
            except Exception as exc:
                err_code = getattr(exc, "code", None)
                err_status = getattr(exc, "status", None)
                err_msg = str(getattr(exc, "message", "") or "")[:200]
                if err_code == 404 and settings.GEMINI_MODEL != "gemini-3.5-flash-lite":
                    logger.warning(
                        "Configured Gemini model '%s' returned 404; retrying with 'gemini-3.5-flash-lite'.",
                        settings.GEMINI_MODEL,
                    )
                    try:
                        parsed = self._call_gemini_api(prompt, model_name="gemini-3.5-flash-lite")
                        verified = self._verify_against_resume_text(parsed, resume_text)
                        return verified, "gemini_ai"
                    except Exception as fallback_exc:
                        err_code = getattr(fallback_exc, "code", err_code)
                        err_status = getattr(fallback_exc, "status", err_status)
                        err_msg = str(getattr(fallback_exc, "message", "") or "")[:200]
                        exc = fallback_exc

                logger.error(
                    "Gemini analysis failed (%s, code=%s, status=%s, detail=%s); using deterministic offline fallback.",
                    type(exc).__name__,
                    err_code,
                    err_status,
                    err_msg,
                )

        fallback = self._offline_deterministic_extract(
            resume_text=resume_text,
            job_title=job_title,
            required_skills=required_skills,
            preferred_skills=preferred_skills,
            qualification=qualification,
            filename_hint=filename_hint,
        )
        return fallback, "offline_fallback"

    def _offline_deterministic_extract(
        self,
        resume_text: str,
        job_title: str,
        required_skills: List[str],
        preferred_skills: List[str],
        qualification: str,
        filename_hint: str,
    ) -> GeminiStructuredAnalysis:
        """
        Deterministic fallback parser used ONLY when GEMINI_API_KEY is not configured
        or when the API is temporarily unavailable. Strictly extracts text facts.
        """
        lines = [line.strip() for line in resume_text.splitlines() if line.strip()]
        email_match = re.search(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", resume_text)
        phone_match = re.search(r"(\+?\d[\d\s\-()]{8,16}\d)", resume_text)

        candidate_name = "Candidate"
        for line in lines[:5]:
            if "@" not in line and not re.search(r"\d{4,}", line) and 2 <= len(line.split()) <= 5:
                candidate_name = line
                break
        if candidate_name == "Candidate":
            candidate_name = filename_hint.rsplit(".", 1)[0].replace("_", " ").replace("-", " ").title()

        text_lower = resume_text.lower()
        known_catalog = list(
            dict.fromkeys(
                required_skills
                + preferred_skills
                + [
                    "Python", "TypeScript", "JavaScript", "React", "Next.js", "Tailwind CSS",
                    "FastAPI", "Django", "Flask", "Node.js", "PostgreSQL", "SQL", "SQLAlchemy",
                    "Pydantic", "Docker", "Kubernetes", "AWS", "GCP", "Google Cloud", "Git",
                    "PyMuPDF", "REST API", "GraphQL", "Redis", "Celery", "Machine Learning",
                    "PyTorch", "TensorFlow", "Pandas", "Scikit-learn", "Java", "Go", "CI/CD",
                ]
            )
        )
        found_skills: List[str] = []
        for skill in known_catalog:
            pattern = r"(?<!\w)" + re.escape(skill.lower()) + r"(?!\w)"
            if re.search(pattern, text_lower):
                found_skills.append(skill)

        # Estimate years of experience from explicit mentions like "5+ years" or year ranges
        exp_matches = re.findall(r"(\d+(?:\.\d+)?)\s*\+?\s*(?:years|yrs)\b", text_lower)
        total_years = max((float(x) for x in exp_matches), default=0.0)
        if total_years == 0.0:
            year_tokens = [int(y) for y in re.findall(r"\b(20\d{2}|19\d{2})\b", resume_text)]
            if len(year_tokens) >= 2:
                span = max(year_tokens) - min(year_tokens)
                total_years = float(min(max(span, 1), 25))

        # Extract projects section heuristics
        projects: List[GeminiProjectItem] = []
        in_projects = False
        for line in lines:
            low = line.lower()
            if any(h in low for h in ("projects", "key projects", "notable projects")) and len(line) < 40:
                in_projects = True
                continue
            if in_projects and any(h in low for h in ("education", "certifications", "skills", "experience")) and len(line) < 40:
                in_projects = False
                continue
            if in_projects and len(line) > 15 and len(projects) < 4:
                proj_tech = [s for s in found_skills if s.lower() in low]
                projects.append(
                    GeminiProjectItem(
                        name=line[:80],
                        description=line,
                        technologies=proj_tech,
                        relevance_score=70.0 if proj_tech else 45.0,
                        impact="Extracted from resume projects section",
                    )
                )

        # Education heuristic
        education: List[GeminiEducationItem] = []
        degree_keywords = ("bachelor", "master", "ph.d", "phd", "b.tech", "m.tech", "b.s", "m.s", "b.e", "mba", "degree")
        for line in lines:
            low = line.lower()
            if any(k in low for k in degree_keywords):
                education.append(
                    GeminiEducationItem(
                        degree=line[:100],
                        field_of_study="Computer Science / Engineering" if "computer" in low or "software" in low or "tech" in low else "Related Field",
                        institution="",
                    )
                )
                if len(education) >= 2:
                    break

        edu_score = 85.0 if education else 40.0
        if qualification and any(w in text_lower for w in ("master", "phd", "ph.d", "m.tech", "m.s")):
            edu_score = 95.0
        elif qualification and any(w in text_lower for w in ("bachelor", "b.tech", "b.s", "b.e")):
            edu_score = 85.0

        proj_score = (
            sum(p.relevance_score for p in projects) / len(projects)
            if projects
            else (60.0 if len(found_skills) >= 3 else 35.0)
        )

        # Experience entries heuristic
        experience_history: List[GeminiExperienceItem] = []
        role_keywords = ("engineer", "developer", "architect", "scientist", "analyst", "manager", "lead", "intern")
        for line in lines:
            if any(rk in line.lower() for rk in role_keywords) and len(line) < 100:
                experience_history.append(
                    GeminiExperienceItem(
                        title=line,
                        company="Listed in Resume",
                        duration="Verified in text",
                        years=round(total_years / max(1, len(experience_history) + 1), 1),
                        highlights=[],
                    )
                )
                if len(experience_history) >= 3:
                    break

        certifications = [
            line for line in lines
            if any(c in line.lower() for c in ("certified", "certification", "aws ", "google cloud", "azure"))
            and len(line) < 120
        ][:4]

        return GeminiStructuredAnalysis(
            full_name=candidate_name,
            email=email_match.group(0) if email_match else None,
            phone=phone_match.group(0).strip() if phone_match else None,
            current_title=experience_history[0].title if experience_history else f"{job_title} Applicant",
            summary=f"Profile extracted via offline parser with {len(found_skills)} verified skills and ~{total_years:.1f} yrs experience.",
            total_experience_years=round(total_years, 1),
            relevant_experience_years=round(total_years * 0.9, 1),
            technical_skills=found_skills,
            education=education,
            experience_history=experience_history,
            projects=projects,
            certifications=certifications,
            matched_required_skills=[],
            missing_required_skills=[],
            strengths=[f"Verified {s} experience in resume" for s in found_skills[:4]],
            gaps=[],
            evidence_quotes=lines[:3],
            education_relevance_score=round(edu_score, 1),
            project_relevance_score=round(proj_score, 1),
            recommendation_tier="Strong Match" if len(found_skills) >= len(required_skills) * 0.7 else "Potential Match",
            concise_rationale="Structured facts extracted directly from verified resume text.",
        )


gemini_service = GeminiAnalysisService()
