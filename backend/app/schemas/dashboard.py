from pydantic import BaseModel


class LanguageStat(BaseModel):
    language: str
    count: int


class ActivityPoint(BaseModel):
    date: str  # AAAA-MM-JJ (UTC)
    count: int


class DashboardStats(BaseModel):
    total_analyses: int
    total_issues: int
    critical_issues: int
    avg_quality_score: float | None  # None s'il n'y a aucune analyse notee
    avg_security_score: float | None
    languages: list[LanguageStat]  # les plus analyses d'abord (5 maximum)
    severity_distribution: dict[str, int]  # Critical / High / Medium / Low
    activity: list[ActivityPoint]  # un point par jour, zeros inclus
