from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.connection import Base


class PullRequestReview(Base):
    """Revue d'une Pull Request: resume + resultat complet (JSON) pour pouvoir la rouvrir."""

    __tablename__ = "pull_request_reviews"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    repository: Mapped[str] = mapped_column(String(140))  # owner/repo
    pr_number: Mapped[int] = mapped_column(Integer)
    title: Mapped[str] = mapped_column(String(300))
    head_sha: Mapped[str | None] = mapped_column(String(64), nullable=True)
    ai_mode: Mapped[str] = mapped_column(String(30), default="disabled")
    files_analyzed: Mapped[int] = mapped_column(Integer, default=0)
    total_issues: Mapped[int] = mapped_column(Integer, default=0)
    issues_in_diff: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    result_json: Mapped[str] = mapped_column(Text)

    user = relationship("User", back_populates="pull_request_reviews")
