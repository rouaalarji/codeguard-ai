from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Response, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.rate_limit import analysis_rate_limit
from app.database.connection import get_db
from app.models.analysis import Analysis
from app.models.user import User
from app.schemas.analysis import (
    AnalysisCreate,
    AnalysisDetail,
    AnalysisSummary,
    StaticAnalysisRequest,
    StaticAnalysisResponse,
)
from app.services import analysis_service
from app.utils.validators import (
    ValidationError,
    decode_upload,
    language_from_filename,
    normalize_language,
    sanitize_filename,
    sanitize_project_name,
    validate_code_text,
)

router = APIRouter(prefix="/api/analysis", tags=["analysis"])


def _http(exc: ValidationError) -> HTTPException:
    return HTTPException(exc.status_code, exc.detail)


@router.post("/static", response_model=StaticAnalysisResponse)
def static_analysis(data: StaticAnalysisRequest, _: User = Depends(get_current_user)):
    """Analyse statique seule (Ruff + Bandit), sans IA et sans sauvegarde."""
    if len(data.code.encode("utf-8")) > settings.max_code_size_bytes:
        raise HTTPException(413, "Code trop grand")
    try:
        return analysis_service.run_static_analysis(data.code, data.language)
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc


@router.post("/code", response_model=AnalysisDetail, status_code=201)
def analyze_code(
    data: AnalysisCreate,
    user: User = Depends(analysis_rate_limit),
    db: Session = Depends(get_db),
):
    """Analyse complete d'un code colle: outils statiques + IA (ou mode demo), puis sauvegarde."""
    try:
        language = normalize_language(data.language)
        code = validate_code_text(data.code, settings.max_code_size_bytes)
        return analysis_service.analyze_and_store(
            db, user,
            code=code,
            language=language,
            project_name=sanitize_project_name(data.project_name),
            source_type="paste",
            use_ai=data.use_ai,
        )
    except ValidationError as exc:
        raise _http(exc) from exc


@router.post("/upload", response_model=AnalysisDetail, status_code=201)
def analyze_upload(
    file: UploadFile = File(...),
    language: str | None = Form(default=None),
    project_name: str | None = Form(default=None),
    use_ai: bool = Form(default=True),
    user: User = Depends(analysis_rate_limit),
    db: Session = Depends(get_db),
):
    """Analyse d'un fichier envoye. Le fichier n'est JAMAIS ecrit sur le disque sous son nom
    d'origine et n'est jamais execute: on lit son texte en memoire (avec une limite de taille)."""
    try:
        filename = sanitize_filename(file.filename)
        detected = language_from_filename(filename)  # refuse les extensions non autorisees
        lang = normalize_language(language) if language else detected
        raw = file.file.read(settings.max_code_size_bytes + 1)  # lecture bornee
        code = decode_upload(raw, settings.max_code_size_bytes)
        return analysis_service.analyze_and_store(
            db, user,
            code=code,
            language=lang,
            project_name=sanitize_project_name(project_name, default=filename),
            source_type="upload",
            use_ai=use_ai,
        )
    except ValidationError as exc:
        raise _http(exc) from exc


@router.get("", response_model=list[AnalysisSummary])
def list_analyses(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return analysis_service.list_summaries(db, user, limit, offset)


def _get_owned(db: Session, user: User, analysis_id: int) -> Analysis:
    # 404 (et pas 403) si l'analyse appartient a quelqu'un d'autre: on ne revele pas son existence
    analysis = db.scalar(
        select(Analysis).where(Analysis.id == analysis_id, Analysis.user_id == user.id)
    )
    if analysis is None:
        raise HTTPException(404, "Analyse introuvable")
    return analysis


@router.get("/{analysis_id}", response_model=AnalysisDetail)
def get_analysis(
    analysis_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    return analysis_service.to_detail(_get_owned(db, user, analysis_id))


@router.delete("/{analysis_id}", status_code=204)
def delete_analysis(
    analysis_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    db.delete(_get_owned(db, user, analysis_id))
    db.commit()
    return Response(status_code=204)
