from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import auth, candidates, dashboard, jobs, matching, resumes, screening
from app.core.config import get_settings
from app.core.database import Base, SessionLocal, engine
from app.core.logging_utils import get_safe_logger
from app.services.seed_service import seed_initial_data

settings = get_settings()
logger = get_safe_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_initial_data(db)
        logger.info("Database initialized and verified.")
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description="Production-ready AI Resume Screening & Candidate Matching Agent powered by FastAPI, PyMuPDF, Google Gemini, and Google Drive.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(dashboard.router)
app.include_router(jobs.router)
app.include_router(resumes.router)
app.include_router(matching.router)
app.include_router(candidates.router)
app.include_router(screening.router)


@app.get("/api/health", tags=["System"])
def health_check():
    return {
        "status": "healthy",
        "service": settings.APP_NAME,
        "gemini_model": settings.GEMINI_MODEL,
    }
