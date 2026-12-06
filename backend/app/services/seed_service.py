import io
from datetime import datetime, timedelta, timezone

from reportlab.lib.pagesizes import LETTER
from reportlab.pdfgen import canvas
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_password
from app.models import ActivityLog, Candidate, Job, MatchResult, Resume, ScreeningRun, User
from app.services.drive_service import drive_storage_service
from app.services.matching_engine import matching_engine
from app.services.gemini_service import (
    GeminiEducationItem,
    GeminiExperienceItem,
    GeminiProjectItem,
    GeminiStructuredAnalysis,
)
from app.services.pdf_service import compute_sha256

settings = get_settings()


def _build_sample_pdf_bytes(title: str, lines: list[str]) -> bytes:
    buffer = io.BytesIO()
    c = canvas.Canvas(buffer, pagesize=LETTER)
    y = 750
    c.setFont("Helvetica-Bold", 14)
    c.drawString(50, y, title)
    y -= 24
    c.setFont("Helvetica", 10)
    for line in lines:
        if y < 60:
            c.showPage()
            c.setFont("Helvetica", 10)
            y = 750
        c.drawString(50, y, line[:95])
        y -= 15
    c.save()
    return buffer.getvalue()


def seed_initial_data(db: Session) -> None:
    """Seeds default recruiter account and realistic demo recruiting data if database is empty."""
    existing_user = db.scalar(
        select(User).where(User.email == settings.DEFAULT_SEED_ADMIN_EMAIL)
    )
    if not existing_user:
        recruiter = User(
            email=settings.DEFAULT_SEED_ADMIN_EMAIL,
            full_name="Elena Rostova",
            hashed_password=hash_password(settings.DEFAULT_SEED_ADMIN_PASSWORD),
            role="admin",
            company_name="TalentLens Enterprise Recruiting",
        )
        db.add(recruiter)
        db.flush()
    else:
        recruiter = existing_user

    job_count = db.scalar(select(func.count(Job.id))) or 0
    if job_count > 0:
        db.commit()
        return

    now = datetime.now(timezone.utc)

    jobs = [
        Job(
            title="Senior Full-Stack AI Engineer",
            department="AI Platform Engineering",
            location="San Francisco, CA / Hybrid",
            employment_type="Full-time",
            description=(
                "Design and scale AI-powered enterprise web applications using Next.js, TypeScript, "
                "FastAPI, Python, PostgreSQL, and Google Gemini API. Lead document parsing pipelines "
                "and transparent ML scoring services."
            ),
            required_skills=["Python", "FastAPI", "Next.js", "TypeScript", "PostgreSQL", "Google Gemini", "SQLAlchemy", "Tailwind CSS"],
            preferred_skills=["PyMuPDF", "Docker", "Google Drive API", "Recharts"],
            min_experience_years=4.0,
            qualification="Bachelor's or Master's Degree in Computer Science or Software Engineering",
            scoring_weights={"skills": 0.50, "experience": 0.20, "projects": 0.20, "education": 0.10},
            status="open",
            created_by=recruiter.id,
            created_at=now - timedelta(days=5),
        ),
        Job(
            title="Backend Systems & Cloud Architect",
            department="Core Infrastructure",
            location="Remote (US / EU)",
            employment_type="Full-time",
            description=(
                "Architect distributed Python/FastAPI microservices, PostgreSQL schemas, containerized "
                "workloads on Kubernetes and GCP, and secure cloud storage integrations."
            ),
            required_skills=["Python", "FastAPI", "PostgreSQL", "Docker", "Kubernetes", "Google Cloud", "REST API"],
            preferred_skills=["Redis", "SQLAlchemy", "CI/CD", "Terraform"],
            min_experience_years=5.0,
            qualification="Bachelor's Degree in Computer Science or Distributed Systems",
            scoring_weights={"skills": 0.50, "experience": 0.20, "projects": 0.20, "education": 0.10},
            status="open",
            created_by=recruiter.id,
            created_at=now - timedelta(days=3),
        ),
        Job(
            title="Frontend Product Engineer (Next.js)",
            department="Product Experience",
            location="New York, NY / Hybrid",
            employment_type="Full-time",
            description=(
                "Craft high-precision SaaS analytics dashboards with Next.js, TypeScript, Tailwind CSS, "
                "and Recharts with WCAG accessibility and crisp data visualization."
            ),
            required_skills=["Next.js", "React", "TypeScript", "Tailwind CSS", "Recharts", "REST API"],
            preferred_skills=["Python", "FastAPI", "Accessibility", "Framer Motion"],
            min_experience_years=3.0,
            qualification="Bachelor's Degree in Computer Science, HCI, or Design Engineering",
            scoring_weights={"skills": 0.50, "experience": 0.20, "projects": 0.20, "education": 0.10},
            status="open",
            created_by=recruiter.id,
            created_at=now - timedelta(days=2),
        ),
    ]
    db.add_all(jobs)
    db.flush()

    sample_profiles = [
        {
            "name": "Aarav Mehta",
            "email": "aarav.mehta@example.com",
            "phone": "+1 (415) 555-0142",
            "location": "San Francisco, CA",
            "title": "Staff Full-Stack AI Engineer",
            "exp_years": 6.5,
            "rel_exp": 6.0,
            "skills": ["Python", "FastAPI", "Next.js", "TypeScript", "PostgreSQL", "Google Gemini", "SQLAlchemy", "Tailwind CSS", "PyMuPDF", "Docker", "Recharts"],
            "education": [GeminiEducationItem(degree="M.S. Computer Science", field_of_study="Artificial Intelligence", institution="Stanford University", graduation_year="2019")],
            "experience": [
                GeminiExperienceItem(title="Staff Full-Stack AI Engineer", company="VectorFlow Systems", duration="2022 - Present", years=4.0, highlights=["Built Gemini document extraction pipelines processing 120k PDFs/month"]),
                GeminiExperienceItem(title="Senior Software Engineer", company="CloudScale Inc.", duration="2019 - 2022", years=2.5, highlights=["Architected FastAPI & PostgreSQL multi-tenant services"]),
            ],
            "projects": [
                GeminiProjectItem(name="DocuSense AI Recruitment Engine", description="Automated PDF resume screening using PyMuPDF, FastAPI, Google Gemini structured JSON, and Next.js analytics dashboard.", technologies=["Python", "FastAPI", "PyMuPDF", "Google Gemini", "Next.js", "PostgreSQL"], relevance_score=96.0, impact="Reduced manual screening time by 78%"),
                GeminiProjectItem(name="Enterprise Talent Graph", description="Built Recharts & Tailwind CSS analytics workbench backed by SQLAlchemy.", technologies=["Next.js", "TypeScript", "Tailwind CSS", "Recharts", "SQLAlchemy"], relevance_score=91.0, impact="Adopted by 45 enterprise recruiters"),
            ],
            "certs": ["Google Cloud Professional Machine Learning Engineer"],
            "edu_score": 98.0,
            "proj_score": 95.0,
            "shortlisted": True,
        },
        {
            "name": "Sophia Chen",
            "email": "sophia.chen@example.com",
            "phone": "+1 (650) 555-0188",
            "location": "Seattle, WA",
            "title": "Senior Backend & AI Platform Engineer",
            "exp_years": 5.5,
            "rel_exp": 5.0,
            "skills": ["Python", "FastAPI", "PostgreSQL", "SQLAlchemy", "Google Gemini", "Docker", "Kubernetes", "Google Cloud", "REST API", "Google Drive API", "TypeScript"],
            "education": [GeminiEducationItem(degree="B.S. Computer Science", field_of_study="Distributed Systems", institution="University of Washington", graduation_year="2020")],
            "experience": [
                GeminiExperienceItem(title="Senior Backend Engineer", company="DataBridge Labs", duration="2021 - Present", years=4.5, highlights=["Engineered Google Drive & GCS encrypted document vaults in FastAPI"]),
            ],
            "projects": [
                GeminiProjectItem(name="Gemini Structured Extraction Gateway", description="High-throughput FastAPI microservice calling Google Gen AI SDK with exponential retry & Pydantic schema validation.", technologies=["Python", "FastAPI", "Google Gemini", "PostgreSQL", "Docker"], relevance_score=92.0, impact="99.94% schema validation pass rate"),
            ],
            "certs": ["AWS Certified Solutions Architect", "CKA Kubernetes Administrator"],
            "edu_score": 90.0,
            "proj_score": 90.0,
            "shortlisted": True,
        },
        {
            "name": "Marcus Vance",
            "email": "marcus.vance@example.com",
            "phone": "+1 (212) 555-0174",
            "location": "New York, NY",
            "title": "Senior Frontend & Design Systems Engineer",
            "exp_years": 4.5,
            "rel_exp": 4.2,
            "skills": ["Next.js", "React", "TypeScript", "Tailwind CSS", "Recharts", "REST API", "Python", "PostgreSQL"],
            "education": [GeminiEducationItem(degree="B.S. Software Engineering", field_of_study="Human-Computer Interaction", institution="Cornell University", graduation_year="2021")],
            "experience": [
                GeminiExperienceItem(title="Senior Frontend Engineer", company="PulseMetrics SaaS", duration="2022 - Present", years=3.5, highlights=["Led Next.js + Tailwind CSS + Recharts analytics redesign"]),
            ],
            "projects": [
                GeminiProjectItem(name="Recruiter Command Center UI", description="Built accessible enterprise dashboard with Recharts visualizations and real-time filtering.", technologies=["Next.js", "React", "TypeScript", "Tailwind CSS", "Recharts"], relevance_score=89.0, impact="40% faster recruiter review workflow"),
            ],
            "certs": ["W3C Web Accessibility Specialist"],
            "edu_score": 88.0,
            "proj_score": 86.0,
            "shortlisted": False,
        },
        {
            "name": "Priya Nair",
            "email": "priya.nair@example.com",
            "phone": "+1 (408) 555-0119",
            "location": "Austin, TX",
            "title": "Machine Learning & Document AI Engineer",
            "exp_years": 4.0,
            "rel_exp": 3.8,
            "skills": ["Python", "FastAPI", "PyMuPDF", "Google Gemini", "PostgreSQL", "SQLAlchemy", "Docker", "Machine Learning"],
            "education": [GeminiEducationItem(degree="M.Tech Data Science", field_of_study="Natural Language Processing", institution="IIT Madras", graduation_year="2022")],
            "experience": [
                GeminiExperienceItem(title="ML Engineer", company="LexiParse AI", duration="2022 - Present", years=4.0, highlights=["Built PyMuPDF + Gemini Flash structured parsing pipelines"]),
            ],
            "projects": [
                GeminiProjectItem(name="FairRank Transparent Scorer", description="Deterministic skill & experience matching engine without demographic bias.", technologies=["Python", "FastAPI", "PyMuPDF", "PostgreSQL"], relevance_score=87.0, impact="Zero protected-attribute leakage across 10k profiles"),
            ],
            "certs": ["TensorFlow Developer Certificate"],
            "edu_score": 94.0,
            "proj_score": 85.0,
            "shortlisted": False,
        },
        {
            "name": "Liam O'Connor",
            "email": "liam.oconnor@example.com",
            "phone": "+1 (312) 555-0193",
            "location": "Chicago, IL",
            "title": "Full-Stack Developer",
            "exp_years": 2.5,
            "rel_exp": 2.0,
            "skills": ["Python", "TypeScript", "React", "PostgreSQL", "Tailwind CSS", "Git"],
            "education": [GeminiEducationItem(degree="B.S. Computer Science", field_of_study="Computer Science", institution="University of Illinois", graduation_year="2023")],
            "experience": [
                GeminiExperienceItem(title="Software Developer", company="FinLedger", duration="2023 - Present", years=2.5, highlights=["Built React & Python REST APIs for internal reporting"]),
            ],
            "projects": [
                GeminiProjectItem(name="Candidate Tracker Lite", description="Simple CRUD application for tracking interview schedules.", technologies=["React", "TypeScript", "PostgreSQL"], relevance_score=62.0, impact="Used by 12-person recruiting team"),
            ],
            "certs": [],
            "edu_score": 84.0,
            "proj_score": 60.0,
            "shortlisted": False,
        },
    ]

    primary_job = jobs[0]
    run = ScreeningRun(
        job_id=primary_job.id,
        triggered_by=recruiter.id,
        status="completed",
        total_resumes=len(sample_profiles),
        processed_count=len(sample_profiles),
        failed_count=0,
        skipped_duplicates=0,
        model_name=settings.GEMINI_MODEL,
        started_at=now - timedelta(hours=4),
        completed_at=now - timedelta(hours=3, minutes=58),
    )
    db.add(run)
    db.flush()

    scores = []
    for idx, p in enumerate(sample_profiles, start=1):
        resume_lines = [
            f"{p['name']} - {p['title']}",
            f"Email: {p['email']} | Phone: {p['phone']} | Location: {p['location']}",
            f"Total Experience: {p['exp_years']} years",
            "Technical Skills: " + ", ".join(p["skills"]),
            "Experience:",
            *[f"- {e.title} at {e.company} ({e.duration}): {'; '.join(e.highlights)}" for e in p["experience"]],
            "Projects:",
            *[f"- {pr.name}: {pr.description} (Tech: {', '.join(pr.technologies)})" for pr in p["projects"]],
            "Education:",
            *[f"- {ed.degree} in {ed.field_of_study}, {ed.institution}" for ed in p["education"]],
        ]
        resume_text = "\n".join(resume_lines)
        pdf_bytes = _build_sample_pdf_bytes(p["name"], resume_lines)
        file_hash = compute_sha256(pdf_bytes)
        filename = f"{p['name'].lower().replace(' ', '_').replace("'", '')}_resume.pdf"
        artifact = drive_storage_service.upload_pdf(filename, pdf_bytes, file_hash)

        candidate = Candidate(
            full_name=p["name"],
            email=p["email"],
            phone=p["phone"],
            location=p["location"],
            current_title=p["title"],
            total_experience_years=p["exp_years"],
            summary=f"{p['title']} with {p['exp_years']} years of verified engineering experience.",
            extracted_skills=p["skills"],
            education=[e.model_dump() for e in p["education"]],
            experience_history=[e.model_dump() for e in p["experience"]],
            projects=[pr.model_dump() for pr in p["projects"]],
            certifications=p["certs"],
        )
        db.add(candidate)
        db.flush()

        resume = Resume(
            job_id=primary_job.id,
            candidate_id=candidate.id,
            uploaded_by=recruiter.id,
            original_filename=filename,
            file_size_bytes=len(pdf_bytes),
            mime_type="application/pdf",
            file_hash=file_hash,
            storage_provider=artifact.storage_provider,
            drive_file_id=artifact.drive_file_id,
            drive_web_view_link=artifact.drive_web_view_link,
            local_file_path=artifact.local_file_path,
            extraction_status="extracted",
            extracted_text=resume_text,
            page_count=1,
        )
        db.add(resume)
        db.flush()

        analysis = GeminiStructuredAnalysis(
            full_name=p["name"],
            email=p["email"],
            phone=p["phone"],
            location=p["location"],
            current_title=p["title"],
            summary=candidate.summary or "",
            total_experience_years=p["exp_years"],
            relevant_experience_years=p["rel_exp"],
            technical_skills=p["skills"],
            education=p["education"],
            experience_history=p["experience"],
            projects=p["projects"],
            certifications=p["certs"],
            evidence_quotes=resume_lines[3:6],
            education_relevance_score=p["edu_score"],
            project_relevance_score=p["proj_score"],
            concise_rationale=f"Verified {len(p['skills'])} technical competencies and {p['rel_exp']} yrs relevant experience.",
        )

        breakdown = matching_engine.score_candidate(
            analysis=analysis,
            resume_text=resume_text,
            required_skills=primary_job.required_skills,
            preferred_skills=primary_job.preferred_skills,
            min_experience_years=primary_job.min_experience_years,
            qualification=primary_job.qualification,
            weights=primary_job.scoring_weights,
        )
        scores.append(breakdown.overall_score)

        match = MatchResult(
            screening_run_id=run.id,
            job_id=primary_job.id,
            candidate_id=candidate.id,
            resume_id=resume.id,
            overall_score=breakdown.overall_score,
            skill_score=breakdown.skill_score,
            experience_score=breakdown.experience_score,
            project_score=breakdown.project_score,
            education_score=breakdown.education_score,
            matching_skills=breakdown.matching_skills,
            missing_skills=breakdown.missing_skills,
            extra_relevant_skills=breakdown.extra_relevant_skills,
            ai_analysis=breakdown.ai_analysis_payload,
            explanation=breakdown.explanation,
            analysis_mode="gemini_ai" if settings.GEMINI_API_KEY else "seeded_demo",
            rank=idx,
            screening_status="completed",
            is_shortlisted=p["shortlisted"],
        )
        db.add(match)

    # Sort ranks properly
    db.flush()
    all_matches = db.scalars(
        select(MatchResult)
        .where(MatchResult.job_id == primary_job.id)
        .order_by(MatchResult.overall_score.desc())
    ).all()
    for rank_idx, m in enumerate(all_matches, start=1):
        m.rank = rank_idx

    run.average_score = round(sum(scores) / len(scores), 2)
    run.top_score = round(max(scores), 2)

    db.add_all(
        [
            ActivityLog(
                user_id=recruiter.id,
                action="job_created",
                entity_type="job",
                entity_id=primary_job.id,
                description=f"Created job requisition '{primary_job.title}'",
                created_at=now - timedelta(days=5),
            ),
            ActivityLog(
                user_id=recruiter.id,
                action="resumes_uploaded",
                entity_type="resume",
                description=f"Uploaded {len(sample_profiles)} candidate PDF resumes to private vault",
                created_at=now - timedelta(hours=5),
            ),
            ActivityLog(
                user_id=recruiter.id,
                action="screening_completed",
                entity_type="screening_run",
                entity_id=run.id,
                description=(
                    f"Completed AI screening for '{primary_job.title}' "
                    f"(avg {run.average_score:.1f}%, top {run.top_score:.1f}%)"
                ),
                created_at=now - timedelta(hours=3, minutes=58),
            ),
        ]
    )
    db.commit()
