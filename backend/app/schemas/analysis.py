from datetime import datetime

from pydantic import BaseModel, Field

from app.schemas.finding import FindingOut, StaticFinding


class StaticAnalysisRequest(BaseModel):
    code: str = Field(min_length=1)
    language: str = Field(default="python")


class StaticAnalysisResponse(BaseModel):
    language: str
    total_issues: int
    findings: list[StaticFinding]
    tool_errors: list[str] = []  # outils qui ont echoue (pour ne rien cacher)


class AnalysisCreate(BaseModel):
    code: str = Field(min_length=1)
    language: str = "python"
    project_name: str | None = Field(default=None, max_length=200)
    use_ai: bool = True  # False = analyse statique seulement (le code ne quitte pas le serveur)


class AnalysisSummary(BaseModel):
    id: int
    project_name: str
    language: str
    source_type: str
    quality_score: float | None
    security_score: float | None
    total_issues: int
    severity_counts: dict[str, int]
    created_at: datetime
    status: str
    ai_mode: str


class AnalysisDetail(AnalysisSummary):
    summary: str | None
    source_code: str | None
    findings: list[FindingOut]
    notices: list[str] = []  # messages a afficher (mode demo, outils en erreur...)
