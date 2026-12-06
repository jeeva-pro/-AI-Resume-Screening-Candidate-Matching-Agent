import hashlib
import re
from dataclasses import dataclass
from typing import Optional

import pymupdf

from app.core.config import get_settings
from app.core.logging_utils import get_safe_logger

logger = get_safe_logger(__name__)
settings = get_settings()

ALLOWED_MIME_TYPES = {
    "application/pdf",
    "application/x-pdf",
    "binary/octet-stream",
    "application/octet-stream",
}


@dataclass
class PDFExtractionResult:
    success: bool
    text: str
    page_count: int
    file_hash: str
    error: Optional[str] = None
    status: str = "extracted"  # extracted | empty | corrupted | invalid


def compute_sha256(file_bytes: bytes) -> str:
    return hashlib.sha256(file_bytes).hexdigest()


def validate_pdf_file(
    filename: str,
    content_type: Optional[str],
    file_bytes: bytes,
) -> Optional[str]:
    """Validate extension, MIME type, size, and PDF magic header."""
    if not filename or not filename.lower().endswith(".pdf"):
        return "Invalid file extension. Only .pdf files are supported."

    if content_type and content_type.lower() not in ALLOWED_MIME_TYPES:
        return f"Unsupported MIME type '{content_type}'. Expected application/pdf."

    if not file_bytes or len(file_bytes) == 0:
        return "Uploaded PDF file is empty (0 bytes)."

    if len(file_bytes) > settings.max_resume_size_bytes:
        return f"File exceeds maximum allowed size of {settings.MAX_RESUME_SIZE_MB} MB."

    if not file_bytes[:10].lstrip().startswith(b"%PDF-"):
        return "Invalid PDF signature. File header does not match PDF specification."

    return None


def clean_extracted_text(raw_text: str) -> str:
    """Normalize whitespace while preserving logical line breaks."""
    lines = []
    for line in raw_text.splitlines():
        normalized = re.sub(r"[ \t]+", " ", line).strip()
        if normalized:
            lines.append(normalized)
    return "\n".join(lines)


def extract_text_from_pdf(file_bytes: bytes) -> PDFExtractionResult:
    """Extract text from PDF bytes using PyMuPDF, safely handling corrupted/empty/encrypted files."""
    file_hash = compute_sha256(file_bytes)

    if not file_bytes or not file_bytes[:10].lstrip().startswith(b"%PDF-"):
        return PDFExtractionResult(
            success=False,
            text="",
            page_count=0,
            file_hash=file_hash,
            error="File is not a valid PDF document.",
            status="corrupted",
        )

    doc = None
    try:
        doc = pymupdf.open(stream=file_bytes, filetype="pdf")
        if doc.is_encrypted:
            # Attempt empty password unlock (some PDFs have owner-only restriction)
            if not doc.authenticate(""):
                return PDFExtractionResult(
                    success=False,
                    text="",
                    page_count=len(doc),
                    file_hash=file_hash,
                    error="PDF is password-protected/encrypted and cannot be read.",
                    status="corrupted",
                )

        page_count = len(doc)
        if page_count == 0:
            return PDFExtractionResult(
                success=False,
                text="",
                page_count=0,
                file_hash=file_hash,
                error="PDF contains zero pages.",
                status="empty",
            )

        pages_text = []
        for page in doc:
            page_text = page.get_text("text") or ""
            if page_text.strip():
                pages_text.append(page_text)

        cleaned = clean_extracted_text("\n".join(pages_text))
        if len(cleaned) < 30:
            return PDFExtractionResult(
                success=False,
                text=cleaned,
                page_count=page_count,
                file_hash=file_hash,
                error="PDF contains no extractable text (possibly scanned image-only or blank).",
                status="empty",
            )

        return PDFExtractionResult(
            success=True,
            text=cleaned,
            page_count=page_count,
            file_hash=file_hash,
            status="extracted",
        )
    except Exception as exc:
        logger.warning("PyMuPDF failed to parse PDF (hash=%s): %s", file_hash[:12], type(exc).__name__)
        return PDFExtractionResult(
            success=False,
            text="",
            page_count=0,
            file_hash=file_hash,
            error=f"Corrupted or unreadable PDF: {type(exc).__name__}",
            status="corrupted",
        )
    finally:
        if doc is not None:
            doc.close()
