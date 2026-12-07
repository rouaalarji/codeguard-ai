from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import get_current_user
from app.core.config import settings
from app.models.user import User
from app.schemas.analysis import StaticAnalysisRequest, StaticAnalysisResponse
from app.services.analysis_service import run_static_analysis

router = APIRouter(prefix="/api/analysis", tags=["analysis"])


@router.post("/static", response_model=StaticAnalysisResponse)
def static_analysis(data: StaticAnalysisRequest, _: User = Depends(get_current_user)):
    """Jour 3: analyse statique seule (Ruff + Bandit), sans sauvegarde.
    Les Jours 4-5 ajouteront l'IA et la sauvegarde en base (POST /api/analysis/code)."""
    if len(data.code.encode("utf-8")) > settings.max_code_size_bytes:
        raise HTTPException(413, "Code trop grand")
    try:
        return run_static_analysis(data.code, data.language)
    except ValueError as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)) from exc
