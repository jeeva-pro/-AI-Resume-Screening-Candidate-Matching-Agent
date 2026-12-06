from datetime import datetime, timezone
from typing import List, Optional

from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.logging_utils import get_safe_logger
from app.models import ActivityLog, Candidate, Job, MatchResult, Resume, ScreeningRun
from app.services.gemini_service import GeminiStructuredAnalysis, gemini_service
from app.services.matching_engine import matching_engine

logger = get_safe_logger(__name__)
settings = get_settings()


def _upsert_candidate(
    db: Session,
    resume: Resume,
    analysis: GeminiStructuredAnalysis,
) -> Candidate:
    candidate: Optional[Candidate] = None
    if resume.candidate_id:
        candidate = db.get(Candidate, resume.candidate_id)

    if not candidate and analysis.email:
        candidate = db.scalar(
            select(Candidate).where(Candidate.email == analysis.email.lower().strip())
        )

    edu_dicts = [e.model_dump() for e in analysis.education]
    exp_dicts = [e.model_dump() for e in analysis.experience_history]
    proj_dicts = [p.model_dump() for p in analysis.projects]

    if candidate:
        candidate.full_name = analysis.full_name or candidate.full_name
        candidate.email = (analysis.email.lower().strip() if analysis.email else candidate.email)
        candidate.phone = analysis.phone or candidate.phone
        candidate.location = analysis.location or candidate.location
        candidate.current_title = analysis.current_title or candidate.current_title
        candidate.total_experience_years = max(candidate.total_experience_years, analysis.total_experience_years)
        candidate.summary = analysis.summary or candidate.summary
        candidate.extracted_skills = list(dict.fromkeys((candidate.extracted_skills or []) + analysis.technical_skills))
        if edu_dicts:
            candidate.education = edu_dicts
        if exp_dicts:
            candidate.experience_history = exp_dicts
        if proj_dicts:
            candidate.projects = proj_dicts
        if analysis.certifications:
            candidate.certifications = list(dict.fromkeys((candidate.certifications or []) + analysis.certifications))
    else:
        candidate = Candidate(
            full_name=analysis.full_name or "Unnamed Candidate",
            email=analysis.email.lower().strip() if analysis.email else None,
            phone=analysis.phone,
            location=analysis.location,
            current_title=analysis.current_title,
            total_experience_years=analysis.total_experience_years,
            summary=analysis.summary,
            extracted_skills=analysis.technical_skills,
            education=edu_dicts,
            experience_history=exp_dicts,
            projects=proj_dicts,
            certifications=analysis.certifications,
        )
        db.add(candidate)
        db.flush()

    resume.candidate_id = candidate.id
    return candidate


def recalculate_job_ranks(db: Session, job_id: str) -> None:
    """Recompute 1-based rank across all completed matches for a job ordered by overall_score desc."""
    matches = db.scalars(
        select(MatchResult)
        .where(MatchResult.job_id == job_id, MatchResult.screening_status == "completed")
        .order_by(desc(MatchResult.overall_score), desc(MatchResult.skill_score))
    ).all()

    for idx, match in enumerate(matches, start=1):
        match.rank = idx


def run_screening_for_job(
    db: Session,
    job: Job,
    triggered_by_user_id: str,
    resume_ids: Optional[List[str]] = None,
    force_reprocess: bool = False,
) -> ScreeningRun:
    """
    Executes AI screening and candidate matching for target resumes against a job.
    Prevents duplicate processing of already-screened resumes unless force_reprocess=True.
    """
    query = select(Resume).where(Resume.extraction_status == "extracted")
    if resume_ids:
        query = query.where(Resume.id.in_(resume_ids))
    else:
        # Screen resumes linked to this job OR unassigned resumes in library if job has none linked
        job_resumes = db.scalars(
            select(Resume).where(Resume.job_id == job.id, Resume.extraction_status == "extracted")
        ).all()
        if job_resumes:
            target_resumes = job_resumes
        else:
            target_resumes = db.scalars(query).all()
    if resume_ids:
        target_resumes = db.scalars(query).all()

    run = ScreeningRun(
        job_id=job.id,
        triggered_by=triggered_by_user_id,
        status="processing",
        total_resumes=len(target_resumes),
        model_name=settings.GEMINI_MODEL if gemini_service.is_configured() else f"{settings.GEMINI_MODEL} (offline-fallback)",
        started_at=datetime.now(timezone.utc),
    )
    db.add(run)
    db.flush()

    processed_scores: List[float] = []
    skipped_duplicates = 0
    failed_count = 0
    seen_hashes_in_job: set[str] = set()
    errors: List[str] = []

    # Preload hashes already screened for this job
    existing_matches = db.scalars(
        select(MatchResult).where(MatchResult.job_id == job.id)
    ).all()
    existing_by_resume = {m.resume_id: m for m in existing_matches}
    if not force_reprocess:
        for m in existing_matches:
            r = db.get(Resume, m.resume_id)
            if r:
                seen_hashes_in_job.add(r.file_hash)

    for resume in target_resumes:
        if not force_reprocess and (resume.id in existing_by_resume or resume.file_hash in seen_hashes_in_job):
            skipped_duplicates += 1
            continue

        if not resume.extracted_text:
            failed_count += 1
            errors.append(f"{resume.original_filename}: No extracted text available.")
            continue

        try:
            analysis, mode = gemini_service.analyze_resume(
                resume_text=resume.extracted_text,
                job_title=job.title,
                job_description=job.description,
                required_skills=job.required_skills or [],
                preferred_skills=job.preferred_skills or [],
                min_experience_years=job.min_experience_years,
                qualification=job.qualification,
                filename_hint=resume.original_filename,
            )

            candidate = _upsert_candidate(db, resume, analysis)
            breakdown = matching_engine.score_candidate(
                analysis=analysis,
                resume_text=resume.extracted_text,
                required_skills=job.required_skills or [],
                preferred_skills=job.preferred_skills or [],
                min_experience_years=job.min_experience_years,
                qualification=job.qualification,
                weights=job.scoring_weights,
            )

            existing = existing_by_resume.get(resume.id)
            if existing:
                existing.screening_run_id = run.id
                existing.candidate_id = candidate.id
                existing.overall_score = breakdown.overall_score
                existing.skill_score = breakdown.skill_score
                existing.experience_score = breakdown.experience_score
                existing.project_score = breakdown.project_score
                existing.education_score = breakdown.education_score
                existing.matching_skills = breakdown.matching_skills
                existing.missing_skills = breakdown.missing_skills
                existing.extra_relevant_skills = breakdown.extra_relevant_skills
                existing.ai_analysis = breakdown.ai_analysis_payload
                existing.explanation = breakdown.explanation
                existing.analysis_mode = mode
                existing.screening_status = "completed"
            else:
                match = MatchResult(
                    screening_run_id=run.id,
                    job_id=job.id,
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
                    analysis_mode=mode,
                    screening_status="completed",
                )
                db.add(match)

            seen_hashes_in_job.add(resume.file_hash)
            processed_scores.append(breakdown.overall_score)
        except Exception as exc:
            failed_count += 1
            errors.append(f"{resume.original_filename}: {type(exc).__name__}")
            logger.error("Screening failed for resume_id=%s: %s", resume.id, type(exc).__name__)

    db.flush()
    recalculate_job_ranks(db, job.id)

    run.processed_count = len(processed_scores)
    run.failed_count = failed_count
    run.skipped_duplicates = skipped_duplicates
    run.average_score = round(sum(processed_scores) / len(processed_scores), 2) if processed_scores else 0.0
    run.top_score = round(max(processed_scores), 2) if processed_scores else 0.0
    run.completed_at = datetime.now(timezone.utc)
    if failed_count > 0 and len(processed_scores) == 0:
        run.status = "failed"
    elif failed_count > 0:
        run.status = "partial_failure"
    else:
        run.status = "completed"
    run.error_summary = "; ".join(errors[:5]) if errors else None

    db.add(
        ActivityLog(
            user_id=triggered_by_user_id,
            action="screening_completed",
            entity_type="screening_run",
            entity_id=run.id,
            description=(
                f"Screened {run.processed_count} resume(s) for '{job.title}' "
                f"(avg {run.average_score:.1f}%, top {run.top_score:.1f}%)"
            ),
            metadata_json={
                "job_id": job.id,
                "processed": run.processed_count,
                "skipped_duplicates": skipped_duplicates,
                "failed": failed_count,
            },
        )
    )
    db.commit()
    db.refresh(run)
    return run
