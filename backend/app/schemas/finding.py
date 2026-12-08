from typing import Literal

from pydantic import BaseModel

Severity = Literal["Critical", "High", "Medium", "Low"]


class StaticFinding(BaseModel):
    """Resultat unifie d'un outil d'analyse statique (Ruff, Bandit)."""

    source: Literal["ruff", "bandit"]
    rule_id: str | None = None
    title: str
    category: str  # security | quality | syntax | performance | bug-risk
    severity: Severity
    description: str
    line_number: int | None = None  # vient de l'outil, jamais invente
    code_snippet: str | None = None
    confidence: str | None = None  # confiance rapportee par l'outil (Bandit)
    reference: str | None = None  # lien CWE si disponible


class FindingOut(BaseModel):
    """Un probleme enregistre (outil statique OU suggestion de l'IA)."""

    model_config = {"from_attributes": True}

    id: int
    source: str  # ruff | bandit | ai
    rule_id: str | None = None
    title: str
    category: str
    severity: str
    description: str
    line_number: int | None = None
    recommendation: str | None = None
    original_code: str | None = None
    corrected_code: str | None = None
    confidence: str | None = None
