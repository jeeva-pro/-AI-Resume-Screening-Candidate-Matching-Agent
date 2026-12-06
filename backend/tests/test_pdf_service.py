import io

from reportlab.lib.pagesizes import LETTER
from reportlab.pdfgen import canvas

from app.services.pdf_service import extract_text_from_pdf, validate_pdf_file


def make_pdf(text_lines: list[str]) -> bytes:
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=LETTER)
    y = 750
    for line in text_lines:
        c.drawString(50, y, line)
        y -= 16
    c.save()
    return buf.getvalue()


def test_validate_pdf_rejects_non_pdf():
    err = validate_pdf_file("resume.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", b"PK\x03\x04")
    assert err is not None
    assert "extension" in err.lower()


def test_validate_pdf_rejects_fake_pdf_header():
    err = validate_pdf_file("fake.pdf", "application/pdf", b"NOT_A_PDF_CONTENT")
    assert err is not None
    assert "signature" in err.lower()


def test_extract_text_from_valid_pdf():
    pdf_bytes = make_pdf([
        "Jordan Taylor",
        "jordan.taylor@example.com | +1 415 555 0199",
        "Senior Python FastAPI and Next.js Engineer with 6 years experience.",
        "Skills: Python, FastAPI, PostgreSQL, Next.js, TypeScript, Docker",
    ])
    assert validate_pdf_file("jordan.pdf", "application/pdf", pdf_bytes) is None
    result = extract_text_from_pdf(pdf_bytes)
    assert result.success is True
    assert result.status == "extracted"
    assert result.page_count == 1
    assert "Jordan Taylor" in result.text
    assert "FastAPI" in result.text


def test_extract_text_handles_corrupted_pdf():
    result = extract_text_from_pdf(b"%PDF-1.7\ncorrupted-garbage-bytes")
    assert result.success is False
    assert result.status == "corrupted"


def test_extract_text_handles_empty_pdf():
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=LETTER)
    c.showPage()
    c.save()
    result = extract_text_from_pdf(buf.getvalue())
    assert result.success is False
    assert result.status == "empty"
