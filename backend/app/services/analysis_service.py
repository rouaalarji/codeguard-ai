"""Orchestration de l'analyse. Jour 3: analyse statique seulement.
Jour 4: on ajoutera l'appel au LLM ici."""
from app.analyzers.python_analyzer import analyze_python
from app.core.config import settings
from app.schemas.analysis import StaticAnalysisResponse

SUPPORTED_STATIC = {"python"}


def run_static_analysis(code: str, language: str) -> StaticAnalysisResponse:
    language = language.lower()
    if language not in SUPPORTED_STATIC:
        raise ValueError(
            f"Analyse statique non disponible pour '{language}' pour le moment "
            f"(langages: {', '.join(sorted(SUPPORTED_STATIC))})."
        )
    findings, errors = analyze_python(code, timeout=settings.analyzer_timeout_seconds)
    return StaticAnalysisResponse(
        language=language, total_issues=len(findings), findings=findings, tool_errors=errors
    )
