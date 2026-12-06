import re
from dataclasses import dataclass
from typing import Any, Dict, List

from app.services.gemini_service import GeminiStructuredAnalysis

SKILL_ALIASES: Dict[str, List[str]] = {
    "react": ["react", "react.js", "reactjs"],
    "next.js": ["next.js", "nextjs", "next"],
    "typescript": ["typescript", "ts"],
    "javascript": ["javascript", "js", "ecmascript"],
    "node.js": ["node.js", "nodejs", "node"],
    "python": ["python", "python3"],
    "postgresql": ["postgresql", "postgres", "psql"],
    "fastapi": ["fastapi", "fast api"],
    "sqlalchemy": ["sqlalchemy", "sql alchemy"],
    "tailwind css": ["tailwind css", "tailwindcss", "tailwind"],
    "google cloud": ["google cloud", "gcp", "google cloud platform"],
    "aws": ["aws", "amazon web services"],
    "kubernetes": ["kubernetes", "k8s"],
    "docker": ["docker", "containers"],
    "machine learning": ["machine learning", "ml"],
    "pymupdf": ["pymupdf", "fitz"],
    "rest api": ["rest api", "restful api", "rest apis", "rest"],
    "google gemini": ["google gemini", "gemini api", "gemini"],
    "google drive api": ["google drive api", "google drive"],
    "recharts": ["recharts"],
    "pydantic": ["pydantic"],
}


def normalize_skill(skill: str) -> str:
    s = skill.strip().lower()
    for canonical, variants in SKILL_ALIASES.items():
        if s == canonical or s in variants:
            return canonical
    return s


def skill_in_text(skill: str, resume_text_lower: str, verified_skill_norms: set[str]) -> bool:
    norm = normalize_skill(skill)
    if norm in verified_skill_norms:
        return True

    variants = SKILL_ALIASES.get(norm, [skill.strip().lower()])
    for variant in variants:
        pattern = r"(?<!\w)" + re.escape(variant) + r"(?!\w)"
        if re.search(pattern, resume_text_lower):
            return True
    return False


@dataclass
class MatchingScoreBreakdown:
    overall_score: float
    skill_score: float
    experience_score: float
    project_score: float
    education_score: float
    matching_skills: List[str]
    missing_skills: List[str]
    extra_relevant_skills: List[str]
    explanation: str
    ai_analysis_payload: Dict[str, Any]


class CandidateMatchingEngine:
    """
    Transparent, deterministic Python candidate matching engine.
    Default weights:
      - Required skill matching: 50%
      - Relevant experience:     20%
      - Project relevance:       20%
      - Education relevance:     10%
    Strictly excludes all protected attributes.
    """

    DEFAULT_WEIGHTS = {
        "skills": 0.50,
        "experience": 0.20,
        "projects": 0.20,
        "education": 0.10,
    }

    def score_candidate(
        self,
        analysis: GeminiStructuredAnalysis,
        resume_text: str,
        required_skills: List[str],
        preferred_skills: List[str],
        min_experience_years: float,
        qualification: str,
        weights: Dict[str, float] | None = None,
    ) -> MatchingScoreBreakdown:
        w = weights or self.DEFAULT_WEIGHTS
        w_skills = float(w.get("skills", 0.50))
        w_exp = float(w.get("experience", 0.20))
        w_proj = float(w.get("projects", 0.20))
        w_edu = float(w.get("education", 0.10))

        text_lower = resume_text.lower()
        verified_norms = {normalize_skill(s) for s in analysis.technical_skills}

        # 1. Required Skill Matching (50%)
        matching_skills: List[str] = []
        missing_skills: List[str] = []
        for req in required_skills:
            if skill_in_text(req, text_lower, verified_norms):
                matching_skills.append(req)
            else:
                missing_skills.append(req)

        preferred_matched: List[str] = [
            pref for pref in preferred_skills
            if skill_in_text(pref, text_lower, verified_norms)
        ]

        if required_skills:
            base_skill_ratio = len(matching_skills) / len(required_skills)
            # Small bonus (up to +8 pts) for preferred skills without exceeding 100
            pref_bonus = (len(preferred_matched) / max(1, len(preferred_skills))) * 8.0 if preferred_skills else 0.0
            skill_score = min(100.0, round(base_skill_ratio * 100.0 + pref_bonus, 2))
        else:
            skill_score = 100.0 if verified_norms else 50.0

        req_norms = {normalize_skill(r) for r in required_skills}
        extra_relevant_skills = [
            s for s in analysis.technical_skills
            if normalize_skill(s) not in req_norms
        ][:12]

        # 2. Relevant Experience (20%)
        verified_exp = max(analysis.relevant_experience_years, analysis.total_experience_years * 0.75)
        if min_experience_years <= 0:
            experience_score = 100.0 if verified_exp >= 0 else 70.0
        else:
            ratio = verified_exp / min_experience_years
            if ratio >= 1.0:
                experience_score = 100.0
            else:
                experience_score = round(max(10.0, ratio * 95.0), 2)

        # 3. Project Relevance (20%)
        if analysis.projects:
            # Blend AI project score with deterministic tech overlap in projects
            proj_techs = {
                normalize_skill(t)
                for p in analysis.projects
                for t in p.technologies
            }
            if required_skills:
                proj_overlap = sum(1 for r in required_skills if normalize_skill(r) in proj_techs) / len(required_skills)
            else:
                proj_overlap = 0.7
            deterministic_proj = min(100.0, 45.0 + proj_overlap * 55.0)
            project_score = round((analysis.project_relevance_score * 0.6) + (deterministic_proj * 0.4), 2)
        else:
            project_score = round(min(65.0, max(25.0, analysis.project_relevance_score * 0.6)), 2)

        # 4. Education Relevance (10%)
        if analysis.education:
            edu_text = " ".join(f"{e.degree} {e.field_of_study}" for e in analysis.education).lower()
            qual_lower = qualification.lower()
            bonus = 10.0 if any(tok in edu_text for tok in ("computer", "software", "engineering", "data", "science")) else 0.0
            if "master" in qual_lower and "master" not in edu_text and "ph" not in edu_text:
                deterministic_edu = 72.0 + bonus
            else:
                deterministic_edu = 85.0 + bonus
            education_score = round(min(100.0, (analysis.education_relevance_score * 0.5) + (deterministic_edu * 0.5)), 2)
        else:
            education_score = round(min(60.0, max(30.0, analysis.education_relevance_score)), 2)

        overall_score = round(
            (skill_score * w_skills)
            + (experience_score * w_exp)
            + (project_score * w_proj)
            + (education_score * w_edu),
            2,
        )

        # Recommendation tier
        if overall_score >= 82:
            tier = "Strong Match"
        elif overall_score >= 65:
            tier = "Good Match"
        elif overall_score >= 45:
            tier = "Moderate Match"
        else:
            tier = "Low Match"

        explanation = (
            f"{tier} ({overall_score:.1f}/100): Matched {len(matching_skills)} of {len(required_skills)} "
            f"required skills ({skill_score:.0f}%), verified {verified_exp:.1f} yrs relevant experience "
            f"vs {min_experience_years:.1f} yrs required ({experience_score:.0f}%), "
            f"project alignment {project_score:.0f}%, and education alignment {education_score:.0f}%."
        )
        if missing_skills:
            explanation += f" Missing required skills: {', '.join(missing_skills[:5])}."

        payload = {
            "summary": analysis.summary,
            "recommendation_tier": tier,
            "concise_rationale": analysis.concise_rationale or explanation,
            "verified_experience_years": round(verified_exp, 1),
            "total_experience_years": round(analysis.total_experience_years, 1),
            "strengths": analysis.strengths or [f"Verified competency in {s}" for s in matching_skills[:4]],
            "gaps": analysis.gaps or [f"Missing required skill: {s}" for s in missing_skills[:4]],
            "evidence_quotes": analysis.evidence_quotes[:5],
            "preferred_skills_matched": preferred_matched,
            "projects_evaluated": [p.model_dump() for p in analysis.projects],
            "education_evaluated": [e.model_dump() for e in analysis.education],
            "weights_applied": {
                "skills": w_skills,
                "experience": w_exp,
                "projects": w_proj,
                "education": w_edu,
            },
            "fairness_guardrail": "Protected characteristics (age, gender, religion, caste, race, disability) strictly excluded from extraction and ranking.",
        }

        return MatchingScoreBreakdown(
            overall_score=overall_score,
            skill_score=skill_score,
            experience_score=experience_score,
            project_score=project_score,
            education_score=education_score,
            matching_skills=matching_skills,
            missing_skills=missing_skills,
            extra_relevant_skills=extra_relevant_skills,
            explanation=explanation,
            ai_analysis_payload=payload,
        )


matching_engine = CandidateMatchingEngine()
