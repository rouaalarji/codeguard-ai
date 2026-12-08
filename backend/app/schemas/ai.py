"""Schemas de la reponse JSON attendue du LLM. Tout ce que renvoie l'IA est valide ici."""
from typing import Any, Literal

from pydantic import BaseModel, Field, field_validator

from app.schemas.finding import Severity

Category = Literal[
    "security", "quality", "performance", "bug-risk", "syntax", "best-practice", "duplication"
]
Confidence = Literal["High", "Medium", "Low"]

MAX_TEXT = 2000


def _cap(v: Any) -> Any:
    return v[:MAX_TEXT] if isinstance(v, str) else v


class AIStaticExplanation(BaseModel):
    """Explication d'un resultat d'outil statique (identifie par `ref`)."""

    ref: int
    why_problematic: str = ""
    recommendation: str = ""
    corrected_code: str | None = None
    expected_improvement: str | None = None
    likely_false_positive: bool = False

    _cap_text = field_validator(
        "why_problematic", "recommendation", "corrected_code", "expected_improvement",
        mode="before",
    )(_cap)


class AIFinding(BaseModel):
    """Probleme POTENTIEL propose par l'IA (non confirme par un outil statique)."""

    title: str
    category: Category = "quality"
    severity: Severity = "Low"
    line_number: int | None = None
    description: str = ""
    why_problematic: str = ""
    recommendation: str = ""
    original_code: str | None = None
    corrected_code: str | None = None
    confidence: Confidence = "Low"

    @field_validator("severity", "confidence", mode="before")
    @classmethod
    def _capitalize(cls, v: Any) -> Any:
        return v.strip().capitalize() if isinstance(v, str) else v

    @field_validator("category", mode="before")
    @classmethod
    def _category(cls, v: Any) -> Any:
        allowed = set(Category.__args__)  # type: ignore[attr-defined]
        if isinstance(v, str) and v.strip().lower() in allowed:
            return v.strip().lower()
        return "quality"

    @field_validator("line_number", mode="before")
    @classmethod
    def _line(cls, v: Any) -> Any:
        if isinstance(v, bool):
            return None
        if isinstance(v, (int, str)) and str(v).strip().isdigit():
            return int(v)
        return None

    _cap_text = field_validator(
        "title", "description", "why_problematic", "recommendation",
        "original_code", "corrected_code", mode="before",
    )(_cap)


class AIReview(BaseModel):
    summary: str = ""
    static_explanations: list[AIStaticExplanation] = Field(default_factory=list)
    ai_findings: list[AIFinding] = Field(default_factory=list)

    _cap_summary = field_validator("summary", mode="before")(_cap)
