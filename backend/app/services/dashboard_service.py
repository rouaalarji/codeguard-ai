"""Statistiques du tableau de bord (toujours limitees a l'utilisateur connecte)."""
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.analysis import Analysis
from app.models.finding import Finding
from app.models.user import User
from app.schemas.dashboard import ActivityPoint, DashboardStats, LanguageStat

SEVERITIES = ("Critical", "High", "Medium", "Low")


def _as_utc_date(value: datetime):
    # SQLite renvoie des dates sans fuseau (UTC): on les traite comme de l'UTC.
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc).date()


def get_dashboard_stats(db: Session, user: User, days: int = 14) -> DashboardStats:
    total, issues, avg_quality, avg_security = db.execute(
        select(
            func.count(Analysis.id),
            func.coalesce(func.sum(Analysis.total_issues), 0),
            func.avg(Analysis.quality_score),  # AVG ignore les NULL (analyses echouees)
            func.avg(Analysis.security_score),
        ).where(Analysis.user_id == user.id)
    ).one()

    languages = db.execute(
        select(Analysis.language, func.count(Analysis.id))
        .where(Analysis.user_id == user.id)
        .group_by(Analysis.language)
        .order_by(func.count(Analysis.id).desc(), Analysis.language)
        .limit(5)
    ).all()

    severity_rows = db.execute(
        select(Finding.severity, func.count(Finding.id))
        .join(Analysis, Analysis.id == Finding.analysis_id)
        .where(Analysis.user_id == user.id)
        .group_by(Finding.severity)
    ).all()
    distribution = {sev: 0 for sev in SEVERITIES}
    for severity, count in severity_rows:
        if severity in distribution:
            distribution[severity] = count

    today = datetime.now(timezone.utc).date()
    first_day = today - timedelta(days=days - 1)
    since = datetime(first_day.year, first_day.month, first_day.day, tzinfo=timezone.utc)
    created = db.scalars(
        select(Analysis.created_at).where(Analysis.user_id == user.id, Analysis.created_at >= since)
    ).all()
    per_day: dict = {}
    for value in created:
        day = _as_utc_date(value)
        per_day[day] = per_day.get(day, 0) + 1
    activity = [
        ActivityPoint(date=(first_day + timedelta(days=i)).isoformat(),
                      count=per_day.get(first_day + timedelta(days=i), 0))
        for i in range(days)
    ]

    return DashboardStats(
        total_analyses=total,
        total_issues=int(issues),
        critical_issues=distribution["Critical"],
        avg_quality_score=round(avg_quality, 1) if avg_quality is not None else None,
        avg_security_score=round(avg_security, 1) if avg_security is not None else None,
        languages=[LanguageStat(language=lang, count=count) for lang, count in languages],
        severity_distribution=distribution,
        activity=activity,
    )
