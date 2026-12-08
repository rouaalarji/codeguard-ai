"""Orchestration complete d'une analyse:
validation -> outils statiques -> IA (ou mode demo) -> scores -> sauvegarde."""
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.analyzers.python_analyzer import analyze_python
from app.core.config import settings
from app.models.analysis import Analysis
from app.models.finding import Finding
from app.models.user import User
from app.schemas.ai import AIReview
from app.schemas.analysis import AnalysisDetail, AnalysisSummary, StaticAnalysisResponse
from app.schemas.finding import FindingOut, StaticFinding
from app.services import ai_service
from app.services.demo_knowledge import recommendation_for
from app.services.scoring import compute_scores, severity_counts
from app.utils.validators import ValidationError

STATIC_LANGUAGES = {"python"}  # langages ayant un outil statique
MAX_AI_FINDINGS = 10


# --- Jour 3: analyse statique seule (sans sauvegarde) -------------------------
def run_static_analysis(code: str, language: str) -> StaticAnalysisResponse:
    language = language.lower()
    if language not in STATIC_LANGUAGES:
        raise ValueError(
            f"Analyse statique non disponible pour '{language}' pour le moment "
            f"(langages: {', '.join(sorted(STATIC_LANGUAGES))})."
        )
    findings, errors = analyze_python(code, timeout=settings.analyzer_timeout_seconds)
    return StaticAnalysisResponse(
        language=language, total_issues=len(findings), findings=findings, tool_errors=errors
    )


# --- Messages pour l'interface -------------------------------------------------
def build_notices(analysis: Analysis, tool_errors: list[str] | None = None) -> list[str]:
    notices: list[str] = []
    mode = analysis.ai_mode
    if mode == "demo":
        notices.append(
            "Mode demo: aucune cle GROQ_API_KEY n'est configuree. Les problemes viennent des "
            "outils statiques reels; les recommandations sont PREDEFINIES (pas generees par l'IA)."
        )
    elif mode == "disabled":
        notices.append(
            "Analyse statique seulement: l'IA n'a pas ete utilisee et le code n'a pas ete envoye "
            "a un service externe."
        )
    elif mode == "failed":
        notices.append("L'IA n'a pas pu repondre: seuls les resultats des outils statiques sont affiches.")
    elif mode == "skipped_too_large":
        notices.append(
            f"Code trop long pour l'IA (maximum {settings.ai_max_chars} caracteres): "
            "seuls les outils statiques ont ete utilises."
        )
    elif mode == "live":
        notices.append(
            "Les problemes de source 'ai' sont des suggestions POTENTIELLES de l'IA, non confirmees "
            "par un outil statique. Verifie-les avant de modifier ton code."
        )
        if analysis.language not in STATIC_LANGUAGES:
            notices.append(
                f"Aucun outil statique n'est disponible pour {analysis.language}: tous les "
                "resultats viennent de l'IA."
            )
    notices += [f"Outil en erreur: {e}" for e in (tool_errors or [])]
    return notices


# --- Construction des problemes -------------------------------------------------
def _line_text(lines: list[str], line_number: int | None) -> str | None:
    if line_number is not None and 1 <= line_number <= len(lines):
        return lines[line_number - 1]
    return None


def _join(*parts: str | None) -> str:
    return "\n\n".join(p for p in parts if p)


def _static_drafts(
    lines: list[str], findings: list[StaticFinding], review: AIReview | None, mode: str
) -> list[dict]:
    explanations = {}
    if review:
        for e in review.static_explanations:
            explanations.setdefault(e.ref, e)  # la 1ere explication par ref gagne
    drafts = []
    for i, f in enumerate(findings):
        description = f.description
        recommendation = None
        corrected = None
        if mode == "demo":
            recommendation = recommendation_for(f.rule_id, f.reference)
        elif i in explanations:
            e = explanations[i]
            description = _join(
                f.description,
                f"Pourquoi c'est un probleme: {e.why_problematic}" if e.why_problematic else None,
                "L'IA estime que c'est probablement un faux positif." if e.likely_false_positive else None,
            )
            recommendation = _join(
                e.recommendation,
                f"Amelioration attendue: {e.expected_improvement}" if e.expected_improvement else None,
            ) or None
            corrected = e.corrected_code
        drafts.append(
            {
                "source": f.source,
                "rule_id": f.rule_id,
                "title": f.title,
                "category": f.category,
                "severity": f.severity,
                "description": description,
                "line_number": f.line_number,
                "recommendation": recommendation,
                "original_code": _line_text(lines, f.line_number),  # vrai code, pas celui de l'IA
                "corrected_code": corrected,
                "confidence": f.confidence,
            }
        )
    return drafts


def _ai_drafts(code_lines: list[str], review: AIReview, static_drafts: list[dict]) -> list[dict]:
    drafts = []
    static_keys = {(d["line_number"], d["category"]) for d in static_drafts if d["line_number"]}
    for raw in review.ai_findings[:MAX_AI_FINDINGS]:
        f = ai_service.ground_ai_finding(code_lines, raw)
        if f.line_number is not None and (f.line_number, f.category) in static_keys:
            continue  # deja signale par un outil statique
        drafts.append(
            {
                "source": "ai",
                "rule_id": None,
                "title": f.title,
                "category": f.category,
                "severity": f.severity,
                "description": _join(
                    f.description,
                    f"Pourquoi c'est un probleme: {f.why_problematic}" if f.why_problematic else None,
                ),
                "line_number": f.line_number,
                "recommendation": f.recommendation or None,
                "original_code": f.original_code,
                "corrected_code": f.corrected_code,
                "confidence": f.confidence,
            }
        )
    return drafts


# --- Analyse complete ---------------------------------------------------------
def analyze_and_store(
    db: Session,
    user: User,
    *,
    code: str,
    language: str,
    project_name: str,
    source_type: str,
    use_ai: bool,
) -> AnalysisDetail:
    lines = code.splitlines()

    # 1) Outils statiques (le code n'est jamais execute)
    static_findings: list[StaticFinding] = []
    tool_errors: list[str] = []
    if language in STATIC_LANGUAGES:
        static_findings, tool_errors = analyze_python(code, timeout=settings.analyzer_timeout_seconds)

    # 2) IA / mode demo
    review: AIReview | None = None
    if not use_ai:
        mode = "disabled"
    elif not settings.groq_api_key:
        mode = "demo"
    elif len(code) > settings.ai_max_chars:
        mode = "skipped_too_large"
    else:
        try:
            review = ai_service.review_code(code, language, static_findings)
            mode = "live"
        except ai_service.AIUnavailableError:
            mode = "failed"

    # Sans outil statique ET sans IA, on n'a rien d'honnete a afficher
    if language not in STATIC_LANGUAGES and mode != "live":
        messages = {
            "disabled": f"Aucun outil statique pour {language}: active l'IA pour analyser ce langage.",
            "demo": f"L'analyse de {language} demande l'IA: configure GROQ_API_KEY (le mode demo ne couvre que Python).",
            "skipped_too_large": f"Code trop long pour l'IA (maximum {settings.ai_max_chars} caracteres).",
            "failed": "Le service IA n'a pas repondu: reessaie plus tard.",
        }
        code_http = 502 if mode == "failed" else 400
        raise ValidationError(messages[mode], code_http)

    # 3) Fusion des resultats
    drafts = _static_drafts(lines, static_findings, review, mode)
    if review:
        drafts += _ai_drafts(lines, review, drafts)

    # 4) Scores et statut
    tools_failed = not drafts and bool(tool_errors) and mode != "live"
    if tools_failed:
        status, quality, security = "failed", None, None
    else:
        status = "completed"
        quality, security = compute_scores(drafts)

    # 5) Sauvegarde
    analysis = Analysis(
        user_id=user.id,
        project_name=project_name,
        language=language,
        source_type=source_type,
        quality_score=quality,
        security_score=security,
        total_issues=len(drafts),
        status=status,
        ai_mode=mode,
        summary=(review.summary or None) if review else None,
        source_code=code,
    )
    db.add(analysis)
    db.flush()
    db.add_all(Finding(analysis_id=analysis.id, **d) for d in drafts)
    db.commit()
    db.refresh(analysis)
    return to_detail(analysis, tool_errors=tool_errors)


# --- Conversion vers les schemas de reponse -----------------------------------
def _summary_fields(analysis: Analysis, counts: dict[str, int]) -> dict:
    return {
        "id": analysis.id,
        "project_name": analysis.project_name,
        "language": analysis.language,
        "source_type": analysis.source_type,
        "quality_score": analysis.quality_score,
        "security_score": analysis.security_score,
        "total_issues": analysis.total_issues,
        "severity_counts": counts,
        "created_at": analysis.created_at,
        "status": analysis.status,
        "ai_mode": analysis.ai_mode,
    }


def to_detail(analysis: Analysis, tool_errors: list[str] | None = None) -> AnalysisDetail:
    findings = sorted(analysis.findings, key=lambda f: (f.line_number is None, f.line_number or 0, f.id))
    counts = severity_counts([f.severity for f in findings])
    return AnalysisDetail(
        **_summary_fields(analysis, counts),
        summary=analysis.summary,
        source_code=analysis.source_code,
        findings=[FindingOut.model_validate(f) for f in findings],
        notices=build_notices(analysis, tool_errors),
    )


def list_summaries(db: Session, user: User, limit: int, offset: int) -> list[AnalysisSummary]:
    analyses = db.scalars(
        select(Analysis)
        .where(Analysis.user_id == user.id)
        .order_by(Analysis.created_at.desc(), Analysis.id.desc())
        .limit(limit)
        .offset(offset)
    ).all()
    if not analyses:
        return []
    rows = db.execute(
        select(Finding.analysis_id, Finding.severity, func.count())
        .where(Finding.analysis_id.in_([a.id for a in analyses]))
        .group_by(Finding.analysis_id, Finding.severity)
    ).all()
    per_analysis: dict[int, list[str]] = {}
    for analysis_id, severity, count in rows:
        per_analysis.setdefault(analysis_id, []).extend([severity] * count)
    return [
        AnalysisSummary(**_summary_fields(a, severity_counts(per_analysis.get(a.id, []))))
        for a in analyses
    ]
