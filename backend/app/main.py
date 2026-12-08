from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

import app.models  # noqa: F401  (enregistre les tables)
from app.api import analysis, auth
from app.core.config import settings
from app.database.connection import Base, engine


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
)

app.include_router(auth.router)
app.include_router(analysis.router)


@app.get("/api/health", tags=["health"])
def health():
    # ai_mode: "live" si une cle Groq est configuree, sinon "demo" (le front peut afficher un bandeau)
    return {
        "status": "ok",
        "app": settings.app_name,
        "ai_mode": "live" if settings.groq_api_key else "demo",
    }
