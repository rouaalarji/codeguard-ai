from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

import app.models  # noqa: F401  (enregistre les tables)
from app.api import analysis, auth, dashboard, github, reports
from app.core.config import settings
from app.database.connection import Base, engine
from app.services.github_service import GitHubError


@asynccontextmanager
async def lifespan(_: FastAPI):
    # MVP: creation automatique des tables. (Plus tard: Alembic pour les migrations.)
    Base.metadata.create_all(bind=engine)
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
def health():
    # ai_mode: "live" si une cle Groq est configuree, sinon "demo" (le front peut afficher un bandeau)
    return {
        "status": "ok",
        "app": settings.app_name,
        "ai_mode": "live" if settings.groq_api_key else "demo",
    }
