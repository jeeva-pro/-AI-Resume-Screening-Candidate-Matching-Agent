import io

from reportlab.lib.pagesizes import LETTER
from reportlab.pdfgen import canvas


def _pdf_file(name: str, lines: list[str]) -> tuple[str, tuple[str, io.BytesIO, str]]:
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=LETTER)
    y = 750
    for line in lines:
        c.drawString(50, y, line)
        y -= 16
    c.save()
    buf.seek(0)
    return ("files", (name, buf, "application/pdf"))


def test_full_recruitment_workflow(client, auth_headers):
    # 1. Dashboard stats
    dash = client.get("/api/dashboard/stats", headers=auth_headers)
    assert dash.status_code == 200
    assert dash.json()["total_jobs"] >= 1

    # 2. Create a job
    job_resp = client.post(
        "/api/jobs/",
        headers=auth_headers,
        json={
            "title": "Lead AI Backend Engineer",
            "department": "Applied AI",
            "location": "Remote",
            "employment_type": "Full-time",
            "description": "Build scalable FastAPI, PostgreSQL, PyMuPDF, and Gemini AI document matching services.",
            "required_skills": ["Python", "FastAPI", "PostgreSQL", "PyMuPDF", "Google Gemini"],
            "preferred_skills": ["Docker", "SQLAlchemy"],
            "min_experience_years": 3.0,
            "qualification": "Bachelor's Degree in Computer Science",
        },
    )
    assert job_resp.status_code == 201
    job_id = job_resp.json()["id"]

    # 3. Multi-PDF Resume Upload
    files = [
        _pdf_file(
            "elena_dev.pdf",
            [
                "Elena Petrova",
                "elena.petrova@example.com | +1 415 555 0101",
                "Senior Python Developer with 5 years experience",
                "Skills: Python, FastAPI, PostgreSQL, PyMuPDF, Google Gemini, Docker, SQLAlchemy",
                "Projects:",
                "Resume Parser Pipeline using PyMuPDF, FastAPI and Google Gemini",
                "Education: M.S. in Computer Science",
            ],
        ),
        _pdf_file(
            "junior_dev.pdf",
            [
                "Sam Lee",
                "sam.lee@example.com | +1 415 555 0102",
                "Junior Developer with 1 year experience",
                "Skills: Python, HTML, CSS",
                "Education: B.S. in Information Technology",
            ],
        ),
    ]
    upload_resp = client.post(
        "/api/resumes/upload",
        headers=auth_headers,
        data={"job_id": job_id},
        files=files,
    )
    assert upload_resp.status_code == 201
    upload_data = upload_resp.json()
    assert upload_data["uploaded_count"] == 2
    resume_id = upload_data["results"][0]["resume"]["id"]

    # 4. Run Matching Engine
    match_resp = client.post(f"/api/matching/{job_id}", headers=auth_headers)
    assert match_resp.status_code == 200
    run_data = match_resp.json()
    assert run_data["processed_count"] == 2
    assert run_data["top_score"] > 0

    # 5. Verify duplicate prevention on second run without force_reprocess
    match_resp_2 = client.post(f"/api/matching/{job_id}", headers=auth_headers)
    assert match_resp_2.status_code == 200
    assert match_resp_2.json()["skipped_duplicates"] == 2

    # 6. Fetch Top Candidates & Results
    top_resp = client.get(f"/api/matching/{job_id}/top-candidates?limit=10", headers=auth_headers)
    assert top_resp.status_code == 200
    items = top_resp.json()["items"]
    assert len(items) == 2
    assert items[0]["overall_score"] >= items[1]["overall_score"]
    assert items[0]["rank"] == 1

    # 7. Candidate Profile & Authorized PDF Download
    cand_id = items[0]["candidate_id"]
    cand_resp = client.get(f"/api/candidates/{cand_id}", headers=auth_headers)
    assert cand_resp.status_code == 200
    assert cand_resp.json()["full_name"]

    dl_resp = client.get(f"/api/resumes/{resume_id}/download", headers=auth_headers)
    assert dl_resp.status_code == 200
    assert dl_resp.headers["content-type"] == "application/pdf"
    assert dl_resp.content.startswith(b"%PDF-")

    # 8. Screening History
    hist_resp = client.get("/api/screening/history", headers=auth_headers)
    assert hist_resp.status_code == 200
    assert hist_resp.json()["total"] >= 1
