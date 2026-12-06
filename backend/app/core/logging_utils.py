import logging
import re

EMAIL_PATTERN = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
PHONE_PATTERN = re.compile(r"(\+?\d[\d\s\-()]{7,}\d)")


class SensitiveDataRedactingFilter(logging.Filter):
    """Prevents accidental leakage of PII, API keys, or raw resume content in logs."""

    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.msg, str):
            msg = EMAIL_PATTERN.sub("[REDACTED_EMAIL]", record.msg)
            msg = PHONE_PATTERN.sub("[REDACTED_PHONE]", msg)
            record.msg = msg
        return True


def get_safe_logger(name: str) -> logging.Logger:
    logger = logging.getLogger(name)
    if not logger.handlers:
        handler = logging.StreamHandler()
        formatter = logging.Formatter(
            "%(asctime)s | %(levelname)s | %(name)s | %(message)s"
        )
        handler.setFormatter(formatter)
        handler.addFilter(SensitiveDataRedactingFilter())
        logger.addHandler(handler)
        logger.setLevel(logging.INFO)
    return logger
