# Deploying TalentLens AI to Railway (Docker)

This repository is structured as a two-service Docker monorepo ready for Railway:

- `backend/` — FastAPI + PyMuPDF + Google Gemini + Google Drive + PostgreSQL ([backend/Dockerfile](backend/Dockerfile), [backend/railway.toml](backend/railway.toml))
- `frontend/` — Next.js 15 + Tailwind CSS + Recharts ([frontend/Dockerfile](frontend/Dockerfile), [frontend/railway.toml](frontend/railway.toml))

---

## Step 1: Create the Backend Service on Railway

1. In your Railway project, click **+ New -> GitHub Repo** and select this repository.
2. Open **Settings -> Source -> Root Directory** and set it to:
   ```text
   backend
   ```
   Railway will automatically detect `backend/Dockerfile` and `backend/railway.toml` (healthcheck `/api/health`, dynamic `$PORT`).
3. Add a **PostgreSQL** database in Railway (or use your Neon PostgreSQL URL).
4. Set these **Variables** on the Backend service:
   ```env
   DATABASE_URL=${{Postgres.DATABASE_URL}}
   SECRET_KEY=replace-with-a-64-char-random-secret
   GEMINI_API_KEY=your-google-gemini-api-key
   GEMINI_MODEL=gemini-3.5-flash-lite
   CORS_ORIGINS=https://your-frontend-domain.up.railway.app
   GOOGLE_DRIVE_ENABLED=false
   ```
   > **Google Drive on Railway (Optional):** Set `GOOGLE_DRIVE_ENABLED=true` and paste your Service Account JSON key directly into `GOOGLE_DRIVE_CREDENTIALS_JSON` (no file mount needed!).
5. Generate a public domain in **Settings -> Networking** (e.g. `https://talentlens-api.up.railway.app`).

---

## Step 2: Create the Frontend Service on Railway

1. In the same Railway project, click **+ New -> GitHub Repo** and select the same repository again.
2. Open **Settings -> Source -> Root Directory** and set it to:
   ```text
   frontend
   ```
   Railway will detect `frontend/Dockerfile` and `frontend/railway.toml`.
3. Set this **Variable** on the Frontend service **before** building (Next.js embeds `NEXT_PUBLIC_*` at build time):
   ```env
   NEXT_PUBLIC_API_URL=https://talentlens-api.up.railway.app
   ```
   *(Replace with your Backend service's Railway URL without a trailing slash.)*
4. Generate a public domain for the Frontend service (e.g. `https://talentlens-web.up.railway.app`).
5. Go back to the Backend service's `CORS_ORIGINS` variable and update it to your Frontend domain (`https://talentlens-web.up.railway.app`).

---

## Step 3: Verify Deployment

- Backend health check: `https://<backend-domain>/api/health`
- Frontend login: `https://<frontend-domain>/login`
  - Default seeded demo credentials (configurable via `DEFAULT_SEED_ADMIN_EMAIL` / `DEFAULT_SEED_ADMIN_PASSWORD`):
    - **Email:** `recruiter@talentlens.ai`
    - **Password:** `Recruiter@2026`
