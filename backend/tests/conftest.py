from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import app.models  # noqa: F401
from app.core.config import settings
from app.core.rate_limit import analysis_limiter, github_limiter
from app.database.connection import Base, get_db
from app.main import app
from app.services import github_service

SAMPLES = Path(__file__).resolve().parent.parent / "samples"


@pytest.fixture(autouse=True)
def isolate_settings(monkeypatch):
    """Chaque test part sans cle IA (mode demo) et avec un limiteur vide."""
    monkeypatch.setattr(settings, "groq_api_key", "")
    monkeypatch.setattr(settings, "github_token_encryption_key", "")

    def no_network(request):
        raise AssertionError(f"Appel reseau reel interdit dans les tests: {request.url}")

    # Aucun test ne doit contacter GitHub pour de vrai (les tests GitHub installent un faux serveur)
    monkeypatch.setattr(github_service, "HTTP_TRANSPORT", httpx.MockTransport(no_network))
    analysis_limiter.reset()
    github_limiter.reset()
    yield
    analysis_limiter.reset()
    github_limiter.reset()


@pytest.fixture()
def client():
    # Base SQLite en memoire: les tests n'ont pas besoin de PostgreSQL
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)

    def override_get_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    yield TestClient(app)  # sans "with": le lifespan (PostgreSQL) n'est pas lance
    app.dependency_overrides.clear()


@pytest.fixture()
def auth_headers(client):
    client.post(
        "/api/auth/register",
        json={"username": "chadha", "email": "chadha@example.com", "password": "StrongPass123"},
    )
    res = client.post(
        "/api/auth/login", data={"username": "chadha@example.com", "password": "StrongPass123"}
    )
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


@pytest.fixture()
def vulnerable_code():
    return (SAMPLES / "vulnerable.py").read_text(encoding="utf-8")


@pytest.fixture()
def clean_code():
    return (SAMPLES / "clean.py").read_text(encoding="utf-8")


@pytest.fixture()
def second_headers(client):
    client.post(
        "/api/auth/register",
        json={"username": "autre", "email": "autre@example.com", "password": "StrongPass123"},
    )
    res = client.post(
        "/api/auth/login", data={"username": "autre@example.com", "password": "StrongPass123"}
    )
    return {"Authorization": f"Bearer {res.json()['access_token']}"}
