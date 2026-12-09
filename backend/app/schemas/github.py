import re
from datetime import datetime

from pydantic import BaseModel, Field, field_validator


class GitHubConnectRequest(BaseModel):
    # Les tokens GitHub (ghp_..., github_pat_...) ne contiennent que lettres, chiffres et "_"
    token: str = Field(min_length=20, max_length=255)

    @field_validator("token")
    @classmethod
    def _clean(cls, v: str) -> str:
        v = v.strip()
        # ASCII strict: str.isalnum() accepterait aussi "é", ce qui casserait l'en-tete HTTP
        if not re.fullmatch(r"[A-Za-z0-9_]+", v):
            raise ValueError("Format de token invalide")
        return v

    # Ne jamais afficher le token (journaux, messages d'erreur de validation...)
    def __repr__(self) -> str:  # pragma: no cover - securite
        return "GitHubConnectRequest(token=***)"


class GitHubStatus(BaseModel):
    connected: bool
    github_username: str | None = None
    connected_at: datetime | None = None
    warnings: list[str] = []


class RepoOut(BaseModel):
    full_name: str
    name: str
    owner: str
    private: bool
    fork: bool
    archived: bool
    description: str | None = None
    language: str | None = None
    default_branch: str | None = None
    updated_at: str | None = None
    html_url: str


class RepoPage(BaseModel):
    items: list[RepoOut]
    page: int
    has_next: bool


class RepoFile(BaseModel):
    path: str
    size: int
    sha: str | None = None
    language: str


class RepoFilesResponse(BaseModel):
    repository: str
    ref: str
    truncated: bool  # GitHub ou CodeGuard n'ont pas pu lister tous les fichiers
    files: list[RepoFile]


class GitHubAnalyzeRequest(BaseModel):
    path: str = Field(min_length=1, max_length=500)
    ref: str | None = Field(default=None, max_length=200)
    use_ai: bool = True
    # Obligatoire pour envoyer le code d'un depot PRIVE a un service IA externe
    consent_external_ai: bool = False


class PullRequestOut(BaseModel):
    number: int
    title: str
    state: str  # open | closed
    merged: bool
    draft: bool
    author: str | None
    created_at: str | None
    updated_at: str | None
    html_url: str
    head_ref: str | None
    head_sha: str | None
    base_ref: str | None


class PullRequestPage(BaseModel):
    items: list[PullRequestOut]
    page: int
    has_next: bool


class PullRequestFile(BaseModel):
    filename: str
    previous_filename: str | None = None
    status: str
    additions: int
    deletions: int
    changes: int
    analyzable: bool  # fichier de code supporte, non supprime
    language: str | None = None
    patch: str | None = None  # diff (seulement si include_patch=true)
    patch_too_large: bool = False


class PullRequestFilesResponse(BaseModel):
    pull_request: PullRequestOut
    changed_files: int
    additions: int
    deletions: int
    truncated: bool
    files: list[PullRequestFile]
