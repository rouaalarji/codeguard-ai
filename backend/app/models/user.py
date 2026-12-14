from datetime import datetime, timezone

from sqlalchemy import DateTime, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.connection import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    username: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    hashed_password: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    analyses = relationship("Analysis", back_populates="user", cascade="all, delete-orphan")
    github_connections = relationship(
        "GitHubConnection", back_populates="user", cascade="all, delete-orphan"
    )
    pull_request_reviews = relationship(
        "PullRequestReview", back_populates="user", cascade="all, delete-orphan"
    )
