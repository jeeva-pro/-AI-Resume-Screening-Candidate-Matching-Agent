from app.services.gemini_service import (
    GeminiEducationItem,
    GeminiExperienceItem,
    GeminiProjectItem,
    GeminiStructuredAnalysis,
)
from app.services.matching_engine import matching_engine


def test_matching_engine_weights_and_anti_hallucination():
    resume_text = """
    Alex Rivera
    Senior Software Engineer - 5 years experience
    Skills: Python, FastAPI, PostgreSQL, TypeScript, Next.js
    Projects:
    - AI Document Classifier using Python, FastAPI, and PostgreSQL
    Education: B.S. in Computer Science
    """
    analysis = GeminiStructuredAnalysis(
        full_name="Alex Rivera",
        total_experience_years=5.0,
        relevant_experience_years=5.0,
        technical_skills=["Python", "FastAPI", "PostgreSQL", "TypeScript", "Next.js"],
        education=[GeminiEducationItem(degree="B.S.", field_of_study="Computer Science", institution="MIT")],
        experience_history=[GeminiExperienceItem(title="Senior Software Engineer", company="Acme", years=5.0)],
        projects=[
            GeminiProjectItem(
                name="AI Document Classifier",
                description="Built backend API with FastAPI",
                technologies=["Python", "FastAPI", "PostgreSQL"],
                relevance_score=90.0,
            )
        ],
        education_relevance_score=90.0,
        project_relevance_score=90.0,
    )

    result = matching_engine.score_candidate(
        analysis=analysis,
        resume_text=resume_text,
        required_skills=["Python", "FastAPI", "PostgreSQL", "Kubernetes"],
        preferred_skills=["Next.js"],
        min_experience_years=4.0,
        qualification="Bachelor's Degree in Computer Science",
    )

    assert "Python" in result.matching_skills
    assert "FastAPI" in result.matching_skills
    assert "PostgreSQL" in result.matching_skills
    assert result.missing_skills == ["Kubernetes"]
    assert 70.0 <= result.overall_score <= 95.0
    assert result.experience_score == 100.0
    assert "Kubernetes" in result.explanation
    assert "Protected characteristics" in result.ai_analysis_payload["fairness_guardrail"]
