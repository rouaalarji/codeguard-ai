"""Integration GitHub (lecture seule): connexion par token, depots, fichiers, Pull Requests."""
from datetime import datetime, timezone
from typing import Annotated, Iterator, Literal

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.rate_limit import analysis_rate_limit, github_limiter, github_rate_limit
from app.database.connection import get_db
from app.models.github_connection import GitHubConnection
from app.models.user import User
from app.schemas.analysis import AnalysisDetail
from app.schemas.review import (
    PullRequestReviewOut,
    PullRequestReviewRequest,
    PullRequestReviewSummary,
)
from app.schemas.github import (
    GitHubAnalyzeRequest,
    GitHubConnectRequest,
    GitHubStatus,
    PullRequestFile,
    PullRequestFilesResponse,
    PullRequestOut,
    PullRequestPage,
    RepoFile,
    RepoFilesResponse,
    RepoOut,
    RepoPage,
)
from app.models.pull_request_review import PullRequestReview
from app.services import analysis_service, pr_review_service
from app.services.crypto import (
    EncryptionConfigError,
    TokenDecryptionError,
    decrypt_token,
    encrypt_token,
)
from app.services.github_service import (
    ANALYZABLE_PR_STATUSES,
    MAX_PATCH_CHARS,
    GitHubClient,
    GitHubError,
    filter_tree,
    is_analyzable_path,
    language_for_path,
)
from app.utils.validators import (
    ValidationError,
    decode_upload,
    language_from_filename,
    validate_ref,
    validate_repo_path,
)

router = APIRouter(prefix="/api/github", tags=["github"])

# Les noms sont valides par expression reguliere AVANT d'etre inseres dans une URL GitHub.
Owner = Annotated[str, Path(pattern=r"^[A-Za-z0-9][A-Za-z0-9-]{0,38}$")]
Repo = Annotated[str, Path(pattern=r"^[A-Za-z0-9_-][A-Za-z0-9._-]{0,99}$")]
PullNumber = Annotated[int, Path(ge=1, le=10_000_000)]
RefQuery = Annotated[str | None, Query(pattern=r"^[A-Za-z0-9._/-]{1,200}$")]

WRITE_SCOPE_PREFIXES = ("write:", "admin:")
WRITE_SCOPES = {"repo", "delete_repo", "workflow"}


def _token_warnings(token: str, scopes: list[str]) -> list[str]:
    risky = [s for s in scopes if s in WRITE_SCOPES or s.startswith(WRITE_SCOPE_PREFIXES)]
    if risky:
        return [
            f"Ce token a des droits trop larges ({', '.join(risky)}). CodeGuard AI n'a besoin que de la "
            "lecture : crée plutôt un token fine-grained en lecture seule (Contents et Pull requests)."
        ]
    return []


def _http(exc: ValidationError) -> HTTPException:
    return HTTPException(exc.status_code, exc.detail)


def get_github_client(
    user: User = Depends(github_rate_limit), db: Session = Depends(get_db)
) -> Iterator[GitHubClient]:
    connection = db.scalar(
        select(GitHubConnection)
        .where(GitHubConnection.user_id == user.id)
        .order_by(GitHubConnection.id.desc())
    )
    if connection is None:
        raise GitHubError(409, "Aucun compte GitHub connecté. Connecte ton compte d'abord.", "not_connected")
    try:
        token = decrypt_token(connection.encrypted_access_token)
    except (TokenDecryptionError, EncryptionConfigError) as exc:
        raise GitHubError(
            409, "Impossible de relire ton token GitHub : reconnecte ton compte.", "token_unreadable"
        ) from exc
    client = GitHubClient(token)
    try:
        yield client
    finally:
        client.close()


# ------------------------------------------------------------------ Jour 15: connexion
@router.post("/connect", response_model=GitHubStatus)
def connect_github(
    data: GitHubConnectRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Verifie le token aupres de GitHub, le CHIFFRE, puis le stocke. Le token n'est jamais renvoye."""
    github_limiter.hit(f"connect:{user.id}", settings.github_connect_rate_limit, 600)
    client = GitHubClient(data.token)
    try:
        login, scopes = client.get_authenticated_user()
    except GitHubError as exc:
        if exc.code == "token_invalid":
            raise GitHubError(
                400, "GitHub a refusé ce token : vérifie qu'il est correct et non expiré.", "token_rejected"
            ) from exc
        raise
    finally:
        client.close()

    try:
        encrypted = encrypt_token(data.token)
    except EncryptionConfigError as exc:
        raise GitHubError(500, "Configuration de chiffrement invalide côté serveur.", "server_config") from exc

    rows = db.scalars(select(GitHubConnection).where(GitHubConnection.user_id == user.id)).all()
    now = datetime.now(timezone.utc)
    if rows:
        connection = rows[0]
        for extra in rows[1:]:  # une seule connexion par utilisateur
            db.delete(extra)
        connection.github_username = login
        connection.encrypted_access_token = encrypted
        connection.created_at = now
    else:
        connection = GitHubConnection(
            user_id=user.id, github_username=login, encrypted_access_token=encrypted, created_at=now
        )
        db.add(connection)
    db.commit()
    return GitHubStatus(
        connected=True,
        github_username=login,
        connected_at=now,
        warnings=_token_warnings(data.token, scopes),
    )


@router.get("/status", response_model=GitHubStatus)
def github_status(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    connection = db.scalar(
        select(GitHubConnection)
        .where(GitHubConnection.user_id == user.id)
        .order_by(GitHubConnection.id.desc())
    )
    if connection is None:
        return GitHubStatus(connected=False)
    return GitHubStatus(
        connected=True, github_username=connection.github_username, connected_at=connection.created_at
    )


@router.delete("/connection", status_code=204)
def disconnect_github(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Supprime le token stocke (sans erreur s'il n'y en avait pas)."""
    for row in db.scalars(select(GitHubConnection).where(GitHubConnection.user_id == user.id)).all():
        db.delete(row)
    db.commit()
    return Response(status_code=204)


# ------------------------------------------------------------------ Jour 16: depots et fichiers
@router.get("/repositories", response_model=RepoPage)
def list_repositories(
    page: int = Query(default=1, ge=1, le=100),
    per_page: int = Query(default=30, ge=1, le=100),
    client: GitHubClient = Depends(get_github_client),
):
    items, has_next = client.list_repositories(page, per_page)
    repos = [
        RepoOut(
            full_name=r["full_name"],
            name=r["name"],
            owner=(r.get("owner") or {}).get("login", ""),
            private=bool(r.get("private")),
            fork=bool(r.get("fork")),
            archived=bool(r.get("archived")),
            description=r.get("description"),
            language=r.get("language"),
            default_branch=r.get("default_branch"),
            updated_at=r.get("updated_at"),
            html_url=r["html_url"],
        )
        for r in items
    ]
    return RepoPage(items=repos, page=page, has_next=has_next)


@router.get("/repositories/{owner}/{repo}/files", response_model=RepoFilesResponse)
def list_repository_files(
    owner: Owner,
    repo: Repo,
    ref: RefQuery = None,
    client: GitHubClient = Depends(get_github_client),
):
    """Fichiers de code analysables (Python, JS/TS, Java) de la branche par defaut (ou de `ref`)."""
    try:
        ref_value = validate_ref(ref) if ref else "HEAD"
    except ValidationError as exc:
        raise _http(exc) from exc
    tree = client.list_tree(owner, repo, ref_value)
    files, truncated = filter_tree(tree, settings.max_code_size_bytes, settings.github_max_tree_files)
    return RepoFilesResponse(
        repository=f"{owner}/{repo}",
        ref=ref_value,
        truncated=truncated,
        files=[RepoFile(**f) for f in files],
    )


@router.post("/repositories/{owner}/{repo}/analyze", response_model=AnalysisDetail, status_code=201)
def analyze_repository_file(
    owner: Owner,
    repo: Repo,
    data: GitHubAnalyzeRequest,
    user: User = Depends(analysis_rate_limit),
    client: GitHubClient = Depends(get_github_client),
    db: Session = Depends(get_db),
):
    """Analyse UN fichier d'un dépôt (statique + IA). Lecture seule : rien n'est écrit sur GitHub."""
    try:
        path = validate_repo_path(data.path)
        ref = validate_ref(data.ref) if data.ref else None
        language = language_from_filename(path)  # 415 si l'extension n'est pas supportee
    except ValidationError as exc:
        raise _http(exc) from exc

    info = client.get_repository(owner, repo)
    private = bool(info.get("private", True))  # en cas de doute, on considere le depot prive
    # Consentement: le code d'un depot prive ne part vers l'IA externe que si l'utilisateur l'a dit.
    if private and data.use_ai and settings.groq_api_key and not data.consent_external_ai:
        raise GitHubError(
            409,
            "Dépôt privé : confirme l'envoi du code à l'IA (consent_external_ai) ou désactive l'IA (use_ai=false).",
            "consent_required",
        )

    raw = client.read_file(owner, repo, path, ref, settings.max_code_size_bytes)
    try:
        code = decode_upload(raw, settings.max_code_size_bytes)
        return analysis_service.analyze_and_store(
            db,
            user,
            code=code,
            language=language,
            project_name=f"{owner}/{repo}:{path}"[:200],
            source_type="github_file",
            use_ai=data.use_ai,
        )
    except ValidationError as exc:
        raise _http(exc) from exc


# ------------------------------------------------------------------ Jour 17: Pull Requests
@router.get("/pull-requests/{owner}/{repo}", response_model=PullRequestPage)
def list_pull_requests(
    owner: Owner,
    repo: Repo,
    state: Literal["open", "closed", "all"] = "open",
    page: int = Query(default=1, ge=1, le=100),
    per_page: int = Query(default=20, ge=1, le=50),
    client: GitHubClient = Depends(get_github_client),
):
    items, has_next = client.list_pulls(owner, repo, state, page, per_page)
    return PullRequestPage(items=[pr_review_service.pull_out(p) for p in items], page=page, has_next=has_next)


@router.get("/pull-requests/{owner}/{repo}/{number}/files", response_model=PullRequestFilesResponse)
def pull_request_files(
    owner: Owner,
    repo: Repo,
    number: PullNumber,
    include_patch: bool = Query(default=False, description="Inclure le diff de chaque fichier"),
    client: GitHubClient = Depends(get_github_client),
):
    """Fichiers modifies par une Pull Request (+ diff si demande). Rien n'est analyse ici."""
    pull = client.get_pull(owner, repo, number)
    raw_files, truncated = client.list_pull_files(owner, repo, number, settings.github_max_pr_files)
    files = []
    for f in raw_files:
        name = f.get("filename", "")
        patch = f.get("patch") if include_patch else None
        too_large = bool(patch) and len(patch) > MAX_PATCH_CHARS
        files.append(
            PullRequestFile(
                filename=name,
                previous_filename=f.get("previous_filename"),
                status=f.get("status", "modified"),
                additions=f.get("additions", 0),
                deletions=f.get("deletions", 0),
                changes=f.get("changes", 0),
                analyzable=f.get("status") in ANALYZABLE_PR_STATUSES and is_analyzable_path(name),
                language=language_for_path(name),
                patch=None if too_large else patch,
                patch_too_large=too_large,
            )
        )
    return PullRequestFilesResponse(
        pull_request=pr_review_service.pull_out(pull),
        changed_files=pull.get("changed_files", len(files)),
        additions=pull.get("additions", 0),
        deletions=pull.get("deletions", 0),
        truncated=truncated,
        files=files,
    )


# ------------------------------------------------------------------ Jour 18: revue d'une Pull Request
@router.post(
    "/pull-requests/{owner}/{repo}/{number}/review",
    response_model=PullRequestReviewOut,
    status_code=201,
)
def review_pull_request(
    owner: Owner,
    repo: Repo,
    number: PullNumber,
    data: PullRequestReviewRequest,
    user: User = Depends(analysis_rate_limit),
    client: GitHubClient = Depends(get_github_client),
    db: Session = Depends(get_db),
):
    """Analyse les fichiers de code modifies par la PR et repere les lignes ajoutees.
    Depot prive + IA externe: consentement obligatoire. Lecture seule (rien n'est poste sur GitHub)."""
    return pr_review_service.review_pull_request(
        db, user, client, owner, repo, number,
        use_ai=data.use_ai, consent_external_ai=data.consent_external_ai,
    )


def _owned_review(db: Session, user: User, review_id: int) -> PullRequestReview:
    row = db.scalar(
        select(PullRequestReview).where(PullRequestReview.id == review_id, PullRequestReview.user_id == user.id)
    )
    if row is None:
        raise HTTPException(404, "Revue introuvable")
    return row


@router.get("/reviews", response_model=list[PullRequestReviewSummary])
def list_reviews(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(PullRequestReview)
        .where(PullRequestReview.user_id == user.id)
        .order_by(PullRequestReview.created_at.desc(), PullRequestReview.id.desc())
        .limit(limit)
        .offset(offset)
    ).all()
    return [pr_review_service.to_summary(r) for r in rows]


@router.get("/reviews/{review_id}", response_model=PullRequestReviewOut)
def get_review(review_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return pr_review_service.load_review(_owned_review(db, user, review_id))


@router.delete("/reviews/{review_id}", status_code=204)
def delete_review(review_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.delete(_owned_review(db, user, review_id))
    db.commit()
    return Response(status_code=204)
