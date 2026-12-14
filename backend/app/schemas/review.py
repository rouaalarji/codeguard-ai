from datetime import datetime
from typing import Literal

from pydantic import BaseModel

from app.schemas.finding import FindingOut
from app.schemas.github import PullRequestOut


class ReviewFinding(FindingOut):
    # True si la remarque porte sur une ligne AJOUTEE par la Pull Request
    in_diff: bool = False


class ReviewFileResult(BaseModel):
    filename: str
    status: str  # added | modified | renamed ...
    language: str | None = None
    outcome: Literal["analyzed", "skipped", "failed"]
    reason: str | None = None  # pourquoi le fichier est ignore / en echec
    analysis_id: int | None = None  # pour ouvrir l'analyse complete
    quality_score: float | None = None
    security_score: float | None = None
    total_issues: int = 0
    issues_in_diff: int = 0
    diff_available: bool = True
    findings: list[ReviewFinding] = []


class ReviewTotals(BaseModel):
    files_analyzed: int
    files_skipped: int
    files_failed: int
    total_issues: int
    issues_in_diff: int
    severity_in_diff: dict[str, int]


class PullRequestReviewRequest(BaseModel):
    use_ai: bool = True
    consent_external_ai: bool = False


class PullRequestReviewOut(BaseModel):
    id: int
    repository: str
    created_at: datetime
    pull_request: PullRequestOut
    ai_mode: str
    needs_attention: bool  # au moins un probleme Critique/Eleve sur une ligne ajoutee
    notices: list[str]
    totals: ReviewTotals
    truncated: bool  # la PR a plus de fichiers que ce que CodeGuard recupere
    files: list[ReviewFileResult]


class PullRequestReviewSummary(BaseModel):
    id: int
    repository: str
    pr_number: int
    title: str
    head_sha: str | None
    created_at: datetime
    ai_mode: str
    files_analyzed: int
    total_issues: int
    issues_in_diff: int
