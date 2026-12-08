"""Calcul des scores (0-100). Plus c'est haut, mieux c'est."""
from collections import Counter

SEVERITY_WEIGHTS = {"Critical": 25.0, "High": 12.0, "Medium": 5.0, "Low": 1.5}
LOW_PENALTY_CAP = 15.0  # beaucoup de petits avertissements ne doivent pas ecraser le score


def _score(severities: list[str]) -> float:
    penalty = 0.0
    low_penalty = 0.0
    for sev in severities:
        weight = SEVERITY_WEIGHTS.get(sev, 1.5)
        if sev == "Low":
            low_penalty += weight
        else:
            penalty += weight
    penalty += min(low_penalty, LOW_PENALTY_CAP)
    return round(max(0.0, 100.0 - penalty), 1)


def compute_scores(findings: list[dict]) -> tuple[float, float]:
    """Retourne (quality_score, security_score)."""
    quality = _score([f["severity"] for f in findings])
    security = _score([f["severity"] for f in findings if f["category"] == "security"])
    return quality, security


def severity_counts(severities: list[str]) -> dict[str, int]:
    counts = Counter(severities)
    return {s: counts.get(s, 0) for s in ("Critical", "High", "Medium", "Low")}
