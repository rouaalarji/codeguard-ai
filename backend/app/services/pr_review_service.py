"""Revue d'une Pull Request: analyse des fichiers modifies, avec reperage des lignes AJOUTEES.

Principe: on analyse chaque fichier de code tel qu'il est dans la PR (au commit `head`), puis on
marque chaque remarque `in_diff` si elle porte sur une ligne ajoutee par la PR. Ainsi l'utilisateur
voit d'abord ce que SA modification introduit, et pas les defauts deja presents dans le fichier.
Lecture seule: rien n'est ecrit sur GitHub.
"""
import json
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass

from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.rate_limit import analysis_limiter
from app.models.analysis import Analysis
from app.models.pull_request_review import PullRequestReview
from app.models.user import User
from app.schemas.finding import FindingOut
from app.schemas.github import PullRequestOut
from app.schemas.review import (
    PullRequestReviewOut,
    PullRequestReviewSummary,
    ReviewFileResult,
    ReviewFinding,
    ReviewTotals,
)
from app.services import analysis_service
from app.services.github_service import (
    ANALYZABLE_PR_STATUSES,
    GitHubClient,
    GitHubError,
    added_lines_from_patch,
    is_analyzable_path,
    language_for_path,
)
from app.services.scoring import severity_counts
from app.utils.validators import ValidationError, decode_upload

ATTENTION_SEVERITIES = ("Critical", "High")


@dataclass
class _Job:
    entry: dict  # fichier de la PR (reponse GitHub)
    language: str


@dataclass
class _Result:
    job: _Job
    code: str | None = None
    outcome: analysis_service.AnalysisOutcome | None = None
    error: str | None = None  # message si echec
    skipped: str | None = None  # message si ignore


def _review_mode(use_ai: bool) -> str:
    if not use_ai:
        return "disabled"
    return "live" if settings.groq_api_key else "demo"


def _work(client: GitHubClient, owner: str, repo: str, head_sha: str | None, job: _Job, use_ai: bool) -> _Result:
    """Execute dans un thread: telechargement + analyse. N'utilise JAMAIS la base de donnees."""
    result = _Result(job=job)
    path = job.entry["filename"]
    try:
        raw = client.read_file(owner, repo, path, head_sha, settings.max_code_size_bytes)
        code = decode_upload(raw, settings.max_code_size_bytes)
        result.code = code
        result.outcome = analysis_service.compute_analysis(code, job.language, use_ai)
    except ValidationError as exc:
        result.skipped = exc.detail
    except GitHubError as exc:
        result.error = exc.detail
    except Exception:  # noqa: BLE001 - un fichier en erreur ne doit pas faire echouer toute la revue
        result.error = "Erreur inattendue pendant l'analyse de ce fichier."
    return result


def _skip_reason(entry: dict) -> str | None:
    name = entry.get("filename", "")
    if entry.get("status") not in ANALYZABLE_PR_STATUSES:
        return "Fichier supprimé." if entry.get("status") == "removed" else "Statut de fichier non analysé."
    if not is_analyzable_path(name):
        return "Type de fichier non analysé (Python, JavaScript, TypeScript et Java seulement)."
    return None


def _notices(mode: str, truncated: bool, capped: int, in_diff_known: bool) -> list[str]:
    notices = [
        "Les remarques « dans le diff » portent sur les lignes ajoutées par la Pull Request ; "
        "les autres existaient déjà dans le fichier."
    ]
    if mode == "demo":
        notices.append(
            "Mode démo : aucune clé GROQ_API_KEY n'est configurée. Les problèmes viennent des outils "
            "statiques ; les recommandations sont prédéfinies (pas générées par l'IA)."
        )
    elif mode == "disabled":
        notices.append("Analyse statique seulement : le code n'a pas été envoyé à un service d'IA externe.")
    else:
        notices.append("Les problèmes de source « ai » sont des suggestions potentielles, non confirmées par un outil statique.")
    if capped:
        notices.append(f"Seuls {settings.github_review_max_files} fichiers sont analysés par revue ({capped} ignorés).")
    if truncated:
        notices.append("La Pull Request contient plus de fichiers que ce que CodeGuard AI récupère.")
    if not in_diff_known:
        notices.append("Le diff de certains fichiers est indisponible : leurs remarques ne sont pas classées.")
    return notices


def review_pull_request(
    db: Session,
    user: User,
    client: GitHubClient,
    owner: str,
    repo: str,
    number: int,
    *,
    use_ai: bool,
    consent_external_ai: bool,
) -> PullRequestReviewOut:
    pull = client.get_pull(owner, repo, number)
    pr_out = pull_out(pull)
    private = bool(client.get_repository(owner, repo).get("private", True))
    if private and use_ai and settings.groq_api_key and not consent_external_ai:
        raise GitHubError(
            409,
            "Dépôt privé : confirme l'envoi du code à l'IA (consent_external_ai) ou désactive l'IA (use_ai=false).",
            "consent_required",
        )

    raw_files, truncated = client.list_pull_files(owner, repo, number, settings.github_max_pr_files)

    # 1) Quels fichiers analyser ?
    results: list[ReviewFileResult] = []
    jobs: list[_Job] = []
    capped = 0
    for entry in raw_files:
        reason = _skip_reason(entry)
        name = entry.get("filename", "")
        language = language_for_path(name) or "python"
        if not reason:
            reason = analysis_service.language_needs_ai_message(language, use_ai)
        if reason:
            results.append(_file_result(entry, "skipped", reason))
        elif len(jobs) >= settings.github_review_max_files:
            capped += 1
            results.append(_file_result(entry, "skipped", "Limite de fichiers par revue atteinte."))
        else:
            jobs.append(_Job(entry=entry, language=language))

    # Chaque fichier analyse coute une analyse dans le quota (la requete en a deja consomme une)
    if len(jobs) > 1:
        analysis_limiter.hit(str(user.id), settings.analysis_rate_limit, settings.analysis_rate_window_seconds, cost=len(jobs) - 1)

    # 2) Analyse en parallele (telechargement + outils + IA); la base est ecrite ensuite, en serie
    head_sha = (pull.get("head") or {}).get("sha")
    with ThreadPoolExecutor(max_workers=max(1, settings.github_review_workers)) as pool:
        done = list(pool.map(lambda j: _work(client, owner, repo, head_sha, j, use_ai), jobs))

    # 3) Enregistrement + marquage des lignes du diff
    all_diff_known = True
    for res in done:
        entry = res.job.entry
        if res.skipped:
            results.append(_file_result(entry, "skipped", res.skipped))
            continue
        if res.error or res.outcome is None or res.code is None:
            results.append(_file_result(entry, "failed", res.error or "Analyse impossible."))
            continue
        analysis = analysis_service.store_analysis(
            db, user, res.outcome,
            code=res.code,
            language=res.job.language,
            project_name=f"{owner}/{repo}#{number}:{entry['filename']}"[:200],
            source_type="github_pr",
        )
        results.append(_analyzed_result(entry, analysis))
        if not entry.get("patch"):
            all_diff_known = False

    order = {e["filename"]: i for i, e in enumerate(raw_files)}
    results.sort(key=lambda r: order.get(r.filename, 0))

    severity_in_diff = severity_counts(
        [f.severity for r in results for f in r.findings if f.in_diff]
    )
    totals = ReviewTotals(
        files_analyzed=sum(r.outcome == "analyzed" for r in results),
        files_skipped=sum(r.outcome == "skipped" for r in results),
        files_failed=sum(r.outcome == "failed" for r in results),
        total_issues=sum(r.total_issues for r in results),
        issues_in_diff=sum(r.issues_in_diff for r in results),
        severity_in_diff=severity_in_diff,
    )
    mode = _review_mode(use_ai)
    needs_attention = any(severity_in_diff[s] > 0 for s in ATTENTION_SEVERITIES)

    row = PullRequestReview(
        user_id=user.id,
        repository=f"{owner}/{repo}",
        pr_number=number,
        title=pr_out.title[:300],
        head_sha=head_sha,
        ai_mode=mode,
        files_analyzed=totals.files_analyzed,
        total_issues=totals.total_issues,
        issues_in_diff=totals.issues_in_diff,
        result_json="{}",
    )
    db.add(row)
    db.flush()
    out = PullRequestReviewOut(
        id=row.id,
        repository=row.repository,
        created_at=row.created_at,
        pull_request=pr_out,
        ai_mode=mode,
        needs_attention=needs_attention,
        notices=_notices(mode, truncated, capped, all_diff_known),
        totals=totals,
        truncated=truncated,
        files=results,
    )
    row.result_json = out.model_dump_json()
    db.commit()
    return out


# ------------------------------------------------------------------ helpers
def pull_out(p: dict) -> PullRequestOut:
    return PullRequestOut(
        number=p["number"],
        title=p.get("title", ""),
        state=p.get("state", "open"),
        merged=p.get("merged_at") is not None or bool(p.get("merged")),
        draft=bool(p.get("draft")),
        author=(p.get("user") or {}).get("login"),
        created_at=p.get("created_at"),
        updated_at=p.get("updated_at"),
        html_url=p.get("html_url", ""),
        head_ref=(p.get("head") or {}).get("ref"),
        head_sha=(p.get("head") or {}).get("sha"),
        base_ref=(p.get("base") or {}).get("ref"),
    )


def _file_result(entry: dict, outcome: str, reason: str) -> ReviewFileResult:
    name = entry.get("filename", "")
    return ReviewFileResult(
        filename=name,
        status=entry.get("status", "modified"),
        language=language_for_path(name),
        outcome=outcome,  # type: ignore[arg-type]
        reason=reason,
    )


def _analyzed_result(entry: dict, analysis: Analysis) -> ReviewFileResult:
    patch = entry.get("patch")
    added = added_lines_from_patch(patch)
    findings = []
    for f in sorted(analysis.findings, key=lambda x: (x.line_number is None, x.line_number or 0, x.id)):
        base = FindingOut.model_validate(f).model_dump()
        findings.append(ReviewFinding(**base, in_diff=f.line_number in added if f.line_number else False))
    # Les remarques "dans le diff" d'abord
    findings.sort(key=lambda f: (not f.in_diff,))
    return ReviewFileResult(
        filename=entry["filename"],
        status=entry.get("status", "modified"),
        language=analysis.language,
        outcome="analyzed",
        analysis_id=analysis.id,
        quality_score=analysis.quality_score,
        security_score=analysis.security_score,
        total_issues=analysis.total_issues,
        issues_in_diff=sum(f.in_diff for f in findings),
        diff_available=bool(patch),
        findings=findings,
    )


# ------------------------------------------------------------------ lecture / historique
def to_summary(row: PullRequestReview) -> PullRequestReviewSummary:
    return PullRequestReviewSummary(
        id=row.id,
        repository=row.repository,
        pr_number=row.pr_number,
        title=row.title,
        head_sha=row.head_sha,
        created_at=row.created_at,
        ai_mode=row.ai_mode,
        files_analyzed=row.files_analyzed,
        total_issues=row.total_issues,
        issues_in_diff=row.issues_in_diff,
    )


def load_review(row: PullRequestReview) -> PullRequestReviewOut:
    return PullRequestReviewOut.model_validate(json.loads(row.result_json))
