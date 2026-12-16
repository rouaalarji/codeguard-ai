import logging
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

import app.models  # noqa: F401  (enregistre les tables)
from app.api import analysis, auth, dashboard, github, reports
from app.core.config import Settings, settings
from app.database.connection import Base, engine, get_db
from app.database.schema import ensure_schema
from app.services.github_service import GitHubError

logger = logging.getLogger("codeguard")


@asynccontextmanager
async def lifespan(_: FastAPI):
    # MVP: creation des tables manquantes + ajout des colonnes manquantes (ancienne base).
    Base.metadata.create_all(bind=engine)
    added = ensure_schema(engine)
    if added:
        logger.warning("Schema mis a niveau: colonnes ajoutees %s", ", ".join(added))
    if settings.secret_key == Settings.model_fields["secret_key"].default:
        logger.warning("SECRET_KEY par defaut: definis une vraie valeur secrete dans .env avant toute mise en ligne.")
    yield


app = FastAPI(title=settings.app_name, version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition", "Retry-After"],  # lus par le frontend (telechargements, 429)
)

app.include_router(auth.router)
app.include_router(analysis.router)
app.include_router(dashboard.router)
app.include_router(github.router)
app.include_router(reports.router)


@app.exception_handler(RequestValidationError)
async def validation_error_handler(_: Request, exc: RequestValidationError):
    # Par defaut FastAPI renvoie aussi la valeur recue ("input"): on ne veut JAMAIS renvoyer
    # (ni laisser dans des journaux) un mot de passe ou un token mal forme.
    errors = [{"loc": e.get("loc"), "msg": e.get("msg"), "type": e.get("type")} for e in exc.errors()]
    return JSONResponse(status_code=422, content={"detail": errors})


@app.exception_handler(GitHubError)
async def github_error_handler(_: Request, exc: GitHubError):
    # `code` permet au frontend de reagir (ex: not_connected, consent_required)
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail, "code": exc.code})


@app.get("/api/health", tags=["health"])
def health(db: Session = Depends(get_db)):
    """Etat du service. Utilise par Docker (healthcheck) et par le script de test de bout en bout."""
    ai_mode = "live" if settings.groq_api_key else "demo"
    try:
        db.execute(text("SELECT 1"))
    except Exception:  # noqa: BLE001 - toute panne de base = service degrade
        return JSONResponse(
            status_code=503,
            content={"status": "degraded", "app": settings.app_name, "database": "error", "ai_mode": ai_mode},
        )
    return {"status": "ok", "app": settings.app_name, "database": "ok", "ai_mode": ai_mode}
