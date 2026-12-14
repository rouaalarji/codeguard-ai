"""Analyse statique Python avec Ruff (qualite) et Bandit (securite).

Securite:
- Le code analyse n'est JAMAIS execute: Ruff et Bandit lisent seulement le texte.
- subprocess avec une liste d'arguments, sans shell=True.
- Fichier temporaire dans un dossier temporaire supprime a la fin.
- Timeout pour eviter qu'un outil reste bloque.
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

from app.schemas.finding import StaticFinding

SNIPPET_NAME = "snippet.py"

BANDIT_SEVERITY = {"HIGH": "High", "MEDIUM": "Medium", "LOW": "Low"}

# Choix des regles Ruff: erreurs (E), pyflakes (F: variables/imports inutilises),
# bugbear (B: bugs probables), performance (PERF). E501 (ligne trop longue) ignore.
RUFF_ARGS = ["--select", "E,F,B,PERF", "--ignore", "E501", "--isolated", "--no-cache"]


def _run_tool(args: list[str], cwd: str, timeout: int) -> subprocess.CompletedProcess:
    return subprocess.run(  # noqa: S603 - liste d'arguments, pas de shell
        args, cwd=cwd, capture_output=True, text=True, timeout=timeout, check=False
    )


def _ruff_category(code: str | None) -> tuple[str, str]:
    """Retourne (categorie, severite) selon la regle Ruff."""
    if code is None or code == "invalid-syntax":
        return "syntax", "High"  # erreur de syntaxe
    if code.startswith("E9") or code in {"F821", "F822", "F823"}:
        return "bug-risk", "High"  # erreur d'execution probable (nom non defini...)
    if code.startswith("B"):
        return "bug-risk", "Medium"
    if code.startswith("PERF"):
        return "performance", "Low"
    return "quality", "Low"


def _parse_ruff(stdout: str) -> list[StaticFinding]:
    findings = []
    for item in json.loads(stdout or "[]"):
        code = item.get("code")
        category, severity = _ruff_category(code)
        message = item.get("message", "")
        findings.append(
            StaticFinding(
                source="ruff",
                rule_id=code,
                title=(
                    f"Erreur de syntaxe: {message}"
                    if category == "syntax"
                    else f"{code}: {message}"
                ),
                category=category,
                severity=severity,
                description=message,
                line_number=(item.get("location") or {}).get("row"),
                reference=item.get("url"),
            )
        )
    return findings


def _parse_bandit(stdout: str) -> tuple[list[StaticFinding], list[str]]:
    data = json.loads(stdout or "{}")
    findings = []
    for item in data.get("results", []):
        cwe = (item.get("issue_cwe") or {}).get("id")
        findings.append(
            StaticFinding(
                source="bandit",
                rule_id=item.get("test_id"),
                title=f"{item.get('test_id')}: {item.get('test_name', '')}".strip(),
                category="security",
                severity=BANDIT_SEVERITY.get(item.get("issue_severity", "LOW"), "Low"),
                description=item.get("issue_text", ""),
                line_number=item.get("line_number"),
                code_snippet=item.get("code"),
                confidence=str(item.get("issue_confidence", "")).capitalize() or None,
                reference=f"https://cwe.mitre.org/data/definitions/{cwe}.html" if cwe else None,
            )
        )
    errors = [e.get("reason", "erreur Bandit") for e in data.get("errors", [])]
    return findings, errors


def analyze_python(code: str, timeout: int = 30) -> tuple[list[StaticFinding], list[str]]:
    """Retourne (findings, tool_errors). Les findings sont tries par ligne."""
    findings: list[StaticFinding] = []
    tool_errors: list[str] = []

    with tempfile.TemporaryDirectory(prefix="codeguard_") as tmp:
        (Path(tmp) / SNIPPET_NAME).write_text(code, encoding="utf-8")

        # --- Ruff ---
        try:
            res = _run_tool(
                [sys.executable, "-m", "ruff", "check", "--output-format", "json",
                 *RUFF_ARGS, SNIPPET_NAME],
                tmp, timeout,
            )
            # code retour 0 = rien trouve, 1 = problemes trouves, 2 = erreur
            if res.returncode in (0, 1):
                findings += _parse_ruff(res.stdout)
            else:
                tool_errors.append(f"Ruff a échoué : {res.stderr.strip()[:200]}")
        except subprocess.TimeoutExpired:
            tool_errors.append("Ruff : délai dépassé")
        except (json.JSONDecodeError, OSError) as exc:
            tool_errors.append(f"Ruff: {exc}")

        # --- Bandit ---
        try:
            res = _run_tool(
                [sys.executable, "-m", "bandit", "-f", "json", "-q", SNIPPET_NAME],
                tmp, timeout,
            )
            if res.returncode in (0, 1):
                b_findings, b_errors = _parse_bandit(res.stdout)
                findings += b_findings
                tool_errors += [f"Bandit: {e}" for e in b_errors]
            else:
                tool_errors.append(f"Bandit a échoué : {res.stderr.strip()[:200]}")
        except subprocess.TimeoutExpired:
            tool_errors.append("Bandit : délai dépassé")
        except (json.JSONDecodeError, OSError) as exc:
            tool_errors.append(f"Bandit: {exc}")

    findings.sort(key=lambda f: (f.line_number is None, f.line_number or 0))
    return findings, tool_errors
