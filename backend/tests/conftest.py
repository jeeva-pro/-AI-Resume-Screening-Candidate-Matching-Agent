import os
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Configure isolated test environment before importing app modules
TEST_DB_DIR = tempfile.mkdtemp(prefix="talentlens_test_")
os.environ["DATABASE_URL"] = f"sqlite:///{Path(TEST_DB_DIR) / 'test.db'}"
os.environ["LOCAL_RESUME_VAULT_DIR"] = str(Path(TEST_DB_DIR) / "vault")
os.environ["GEMINI_API_KEY"] = ""
os.environ["GOOGLE_DRIVE_ENABLED"] = "false"

from app.core.database import Base, get_db
from app.main import app
from app.services.seed_service import seed_initial_data


@pytest.fixture(scope="session")
def test_engine():
    engine = create_engine(
        os.environ["DATABASE_URL"],
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(bind=engine)
    yield engine
    engine.dispose()


@pytest.fixture(scope="function")
def db_session(test_engine):
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    session = TestingSessionLocal()
    seed_initial_data(session)
    try:
        yield session
    finally:
        session.close()


@pytest.fixture(scope="function")
def client(db_session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture(scope="function")
def auth_headers(client):
    resp = client.post(
        "/api/auth/login",
        json={
            "email": "recruiter@talentlens.ai",
            "password": "Recruiter@2026",
        },
    )
    assert resp.status_code == 200
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
