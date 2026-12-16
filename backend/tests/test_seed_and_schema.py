import pytest
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import settings
from app.database.connection import Base
from app.database.schema import COLUMN_ADDITIONS, ensure_schema
from app.models.analysis import Analysis
from app.scripts import seed_demo
from app.services import ai_service


@pytest.fixture()
def db():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    with sessionmaker(bind=engine)() as session:
        yield session


# ---------------------------------------------------------------- mise a niveau du schema
LEGACY_ANALYSES = """
CREATE TABLE analyses (
    id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, project_name VARCHAR(200) NOT NULL,
    language VARCHAR(30) NOT NULL, source_type VARCHAR(30) NOT NULL, quality_score FLOAT,
    total_issues INTEGER NOT NULL, created_at DATETIME, status VARCHAR(20) NOT NULL
)"""


def test_ensure_schema_adds_missing_columns_and_keeps_data():
    engine = create_engine("sqlite://")
    with engine.begin() as conn:
        conn.execute(text(LEGACY_ANALYSES))
        conn.execute(text("INSERT INTO analyses (id,user_id,project_name,language,source_type,total_issues,status) "
                          "VALUES (1,1,'Ancien projet','python','paste',3,'completed')"))
    added = ensure_schema(engine)
    assert set(added) == {"analyses.security_score", "analyses.ai_mode", "analyses.summary", "analyses.source_code"}
    columns = {c["name"] for c in inspect(engine).get_columns("analyses")}
    assert {name for name, _ in COLUMN_ADDITIONS["analyses"]} <= columns
    with engine.connect() as conn:
        row = conn.execute(text("SELECT project_name, ai_mode, security_score FROM analyses")).one()
    assert row == ("Ancien projet", "disabled", None)  # donnee conservee, valeur par defaut sure


def test_ensure_schema_is_idempotent_and_ignores_missing_tables():
    engine = create_engine("sqlite://")
    assert ensure_schema(engine) == []  # aucune table: rien a faire
    with engine.begin() as conn:
        conn.execute(text(LEGACY_ANALYSES))
    assert len(ensure_schema(engine)) == 4
    assert ensure_schema(engine) == []


def test_orm_works_on_an_upgraded_database():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    with engine.begin() as conn:
        conn.execute(text(LEGACY_ANALYSES))
    Base.metadata.create_all(engine)
    ensure_schema(engine)
    with sessionmaker(bind=engine)() as session:
        session.add(Analysis(user_id=1, project_name="p", language="python", source_type="paste", total_issues=0, status="completed"))
        session.commit()
        assert session.query(Analysis).one().ai_mode == "disabled"


def test_health_checks_the_database(client):
    body = client.get("/api/health").json()
    assert body["status"] == "ok" and body["database"] == "ok"


# ---------------------------------------------------------------- donnees d'exemple
def test_seed_creates_a_working_demo_account_and_real_analyses(client, db):
    user, created = seed_demo.seed(db)
    assert created == len(seed_demo.SAMPLES) and user.email == seed_demo.DEMO_EMAIL
    analyses = db.query(Analysis).filter(Analysis.user_id == user.id).all()
    assert len(analyses) == created
    assert all(a.project_name.startswith("Démo · ") and a.status == "completed" for a in analyses)
    assert {a.ai_mode for a in analyses} == {"demo"}
    by_name = {a.project_name: a for a in analyses}
    assert by_name["Démo · Utilitaires"].quality_score == 100 and by_name["Démo · Utilitaires"].total_issues == 0
    assert by_name["Démo · API de paiement"].quality_score < 60
    assert any(f.rule_id == "B608" for f in by_name["Démo · API de paiement"].findings)  # vraie detection Bandit
    assert any((f.recommendation or "").startswith("[Démo]") for a in analyses for f in a.findings)


def test_seed_spreads_dates_over_the_last_days(db):
    user, _ = seed_demo.seed(db)
    days = {a.created_at.date() for a in db.query(Analysis).filter(Analysis.user_id == user.id)}
    assert len(days) >= 5


def test_seed_never_sends_code_to_the_ai_even_with_a_key(db, monkeypatch):
    monkeypatch.setattr(settings, "groq_api_key", "une-vraie-cle")
    monkeypatch.setattr(ai_service, "call_groq", lambda m: pytest.fail("le code ne doit pas partir vers l'IA"))
    seed_demo.seed(db)
    assert settings.groq_api_key == "une-vraie-cle"  # la cle est restauree apres le seed


def test_seed_is_idempotent_and_reset_recreates(db):
    seed_demo.seed(db)
    _, again = seed_demo.seed(db)
    assert again == 0 and db.query(Analysis).count() == len(seed_demo.SAMPLES)
    _, recreated = seed_demo.seed(db, reset=True)
    assert recreated == len(seed_demo.SAMPLES) and db.query(Analysis).count() == len(seed_demo.SAMPLES)


def test_demo_account_uses_an_email_the_api_accepts(client):
    """Un email invalide (ex: domaine .local) casserait /api/auth/me pour le compte de demo."""
    res = client.post(
        "/api/auth/register",
        json={"username": seed_demo.DEMO_USERNAME, "email": seed_demo.DEMO_EMAIL, "password": seed_demo.DEMO_PASSWORD},
    )
    assert res.status_code == 201
    token = client.post(
        "/api/auth/login", data={"username": seed_demo.DEMO_EMAIL, "password": seed_demo.DEMO_PASSWORD}
    ).json()["access_token"]
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200 and me.json()["email"] == seed_demo.DEMO_EMAIL


def test_seeded_password_is_hashed_and_verifiable(db):
    from app.core.security import verify_password

    user, _ = seed_demo.seed(db)
    assert user.hashed_password != seed_demo.DEMO_PASSWORD
    assert verify_password(seed_demo.DEMO_PASSWORD, user.hashed_password)


def test_seed_command_prints_credentials_without_crashing(monkeypatch, capsys):
    """Regression: afficher l'email apres la fermeture de la session levait DetachedInstanceError."""
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    monkeypatch.setattr(seed_demo, "engine", engine)
    monkeypatch.setattr(seed_demo, "SessionLocal", sessionmaker(bind=engine))
    monkeypatch.setattr("sys.argv", ["seed_demo"])
    seed_demo.main()
    out = capsys.readouterr().out
    assert seed_demo.DEMO_EMAIL in out and seed_demo.DEMO_PASSWORD in out and "créées" in out
    seed_demo.main()  # deuxieme lancement: idempotent
    assert "déjà présentes" in capsys.readouterr().out
