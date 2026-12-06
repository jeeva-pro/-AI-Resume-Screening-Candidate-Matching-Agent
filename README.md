# TalentLens AI — Resume Screening & Candidate Matching Agent

A full-stack, production-ready AI recruitment platform that automates PDF resume parsing, Google Gemini structured candidate analysis, transparent weighted candidate scoring, Top 10 / Top 25 / Top 50 ranking, and private Google Drive PDF archiving.

---

## Architecture Overview

- **Frontend (`frontend/`)**: Next.js 15 (App Router), TypeScript, Tailwind CSS, Recharts, Lucide React — Navy & White enterprise SaaS UI across all 12 workflow pages.
- **Backend (`backend/`)**: Python, FastAPI, Pydantic v2, SQLAlchemy 2.0, JWT Authentication, PyMuPDF (`pymupdf`), Google Gen AI SDK (`google-genai`), Google Drive API (`google-api-python-client`), Tenacity retries.
- **Database**: PostgreSQL (configured via `DATABASE_URL`; includes SQLite fallback for instant local evaluation).
- **Storage**: Private Google Drive folder (`AI_Resume_Screening_Vault`) with local vault backup fallback.

---

## Implemented Pages (12)

1. **Login** (`/login`)
2. **Recruiter Dashboard** (`/`) — KPIs, Recharts Score Distribution & Job Benchmark Analytics, Top Matching Candidates, Recent Screening Activities
3. **Job Management** (`/jobs`)
4. **Create Job** (`/jobs/new`)
5. **Resume Upload** (`/resumes/upload`) — Multi-PDF drag-and-drop, SHA-256 deduplication, PyMuPDF extraction
6. **AI Screening Processing** (`/screening`) — 4-stage pipeline monitor & duplicate-safe execution
7. **Candidate Matching Results** (`/matching`)
8. **Top 50 Candidates** (`/top-candidates`) — Top 10 / Top 25 / Top 50 filter + CSV export
9. **Candidate Profile Details** (`/candidates` & `/candidates/[id]`)
10. **AI Analysis Details** (`/analysis/[matchId]`) — Verified evidence, skill gaps, pillar chart, shortlist & notes
11. **Screening History** (`/history`)
12. **Settings** (`/settings`) — Recruiter profile, Gemini & Google Drive status, fairness policies

---

## Backend API Endpoints

- `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/me`, `PUT /api/auth/settings`, `GET /api/auth/integrations`
- `GET /api/dashboard/stats`
- `POST /api/jobs/`, `GET /api/jobs/`, `GET /api/jobs/{job_id}`, `PATCH /api/jobs/{job_id}`, `DELETE /api/jobs/{job_id}`
- `POST /api/resumes/upload`, `GET /api/resumes/`, `GET /api/resumes/{resume_id}/download`
- `POST /api/matching/{job_id}`, `GET /api/matching/{job_id}/results`, `GET /api/matching/{job_id}/top-candidates`, `GET /api/matching/analysis/{match_id}`
- `GET /api/candidates/`, `GET /api/candidates/{candidate_id}`, `PATCH /api/candidates/matches/{match_id}`
- `GET /api/screening/history`

---

## Quick Start (Local Development)

### 1. Backend Setup

```bash
cd backend
copy .env.example .env
# Edit .env to set GEMINI_API_KEY, DATABASE_URL (PostgreSQL), and Google Drive settings if desired

.venv\Scripts\uvicorn app.main:app --reload --port 8000
```

Default seeded demo recruiter credentials:
- **Email**: `recruiter@talentlens.ai`
- **Password**: `Recruiter@2026`

### 2. Frontend Setup

```bash
cd frontend
copy .env.local.example .env.local
npm run dev
```

Open `http://localhost:3000`.

### 3. Google Gemini Configuration (`backend/.env`)

```env
GEMINI_API_KEY=your_google_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
```

- `GEMINI_API_KEY` is read exclusively by the FastAPI backend and never exposed to Next.js client code.
- If `GEMINI_API_KEY` is left empty, the backend uses a deterministic offline extraction fallback (`analysis_mode=offline_fallback`) so you can still test the full workflow end-to-end.

### 4. Google Drive Private Folder Setup (`backend/.env`)

1. Create a Google Cloud Service Account with the Google Drive API enabled and download its JSON key file.
2. Share your target private Google Drive folder (optional; otherwise the service creates `AI_Resume_Screening_Vault` automatically) with the service account email.
3. Configure `backend/.env`:

```env
GOOGLE_DRIVE_ENABLED=true
GOOGLE_DRIVE_CREDENTIALS_FILE=./secrets/gdrive-service-account.json
GOOGLE_DRIVE_FOLDER_ID=
GOOGLE_DRIVE_FOLDER_NAME=AI_Resume_Screening_Vault
```

### 5. Running Tests & Production Build

```bash
cd backend
.venv\Scripts\pytest.exe -v

cd ../frontend
npm run build
```

### 6. Docker Compose (PostgreSQL + FastAPI + Next.js)

```bash
docker compose up --build
```
