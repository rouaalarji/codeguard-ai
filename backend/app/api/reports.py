"""Rapports telechargeables (Markdown / PDF) d'une analyse ou d'une revue de Pull Request."""
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.connection import get_db
from app.models.analysis import Analysis
from app.models.pull_request_review import PullRequestReview
from app.models.user import User
from app.services import pr_review_service, report_service

router = APIRouter(prefix="/api/reports", tags=["reports"])


def _download(content: str | bytes, media_type: str, filename: str) -> Response:
    return Response(
        content=content,
        media_type=media_type,
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store",  # le rapport peut contenir du code prive
        },
    )


def _owned_analysis(db: Session, user: User, analysis_id: int) -> Analysis:
    analysis = db.scalar(select(Analysis).where(Analysis.id == analysis_id, Analysis.user_id == user.id))
    if analysis is None:
        raise HTTPException(404, "Analyse introuvable")
    return analysis


def _owned_review(db: Session, user: User, review_id: int) -> PullRequestReview:
    row = db.scalar(
        select(PullRequestReview).where(PullRequestReview.id == review_id, PullRequestReview.user_id == user.id)
    )
    if row is None:
        raise HTTPException(404, "Revue introuvable")
    return row


@router.get("/{analysis_id}/markdown")
def analysis_markdown(analysis_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    analysis = _owned_analysis(db, user, analysis_id)
    name = report_service.safe_filename(f"rapport-{analysis.project_name}-{analysis.id}", "md")
    return _download(report_service.analysis_markdown(analysis), "text/markdown; charset=utf-8", name)


@router.get("/{analysis_id}/pdf")
def analysis_pdf(analysis_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    analysis = _owned_analysis(db, user, analysis_id)
    name = report_service.safe_filename(f"rapport-{analysis.project_name}-{analysis.id}", "pdf")
    return _download(report_service.analysis_pdf(analysis), "application/pdf", name)


@router.get("/pull-requests/{review_id}/markdown")
def review_markdown(review_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = _owned_review(db, user, review_id)
    review = pr_review_service.load_review(row)
    name = report_service.safe_filename(f"revue-{row.repository}-pr-{row.pr_number}", "md")
    return _download(report_service.review_markdown(review), "text/markdown; charset=utf-8", name)


@router.get("/pull-requests/{review_id}/pdf")
def review_pdf(review_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = _owned_review(db, user, review_id)
    review = pr_review_service.load_review(row)
    name = report_service.safe_filename(f"revue-{row.repository}-pr-{row.pr_number}", "pdf")
    return _download(report_service.review_pdf(review), "application/pdf", name)
