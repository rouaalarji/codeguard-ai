import json

import httpx
import pytest

from app.core.config import settings
from app.database.connection import get_db
from app.main import app
from app.models.analysis import Analysis
from app.services import ai_service, github_service, report_service
from fakes import VULN, FakeGitHub

TOKEN = "github_pat_" + "A1b2C3d4E5" * 4


def _analyze(client, headers, code=VULN, **extra):
    res = client.post("/api/analysis/code", json={"code": code, "language": "python", **extra}, headers=headers)
    assert res.status_code == 201, res.text
    return res.json()


def _orm_analysis(analysis_id):
    gen = app.dependency_overrides[get_db]()
    db = next(gen)
    return db, gen, db.get(Analysis, analysis_id)


# ============================================================ Markdown d'analyse
def test_markdown_report_contains_everything_requested(client, auth_headers):
    a = _analyze(client, auth_headers, project_name="API paiement")
    res = client.get(f"/api/reports/{a['id']}/markdown", headers=auth_headers)
    assert res.status_code == 200
    assert res.headers["content-type"].startswith("text/markdown")
    assert res.headers["content-disposition"] == 'attachment; filename="rapport-api-paiement-%d.md"' % a["id"]
    assert res.headers["x-content-type-options"] == "nosniff" and res.headers["cache-control"] == "no-store"
    md = res.text
    assert md.startswith("# Rapport de revue de code")
    for expected in ["API paiement", "Python", "Date de l'analyse", "Score de qualité global", "Score de sécurité",
                     "## Résultats de sécurité", "## Autres problèmes détectés", "B602", "shell=True",
                     "**Recommandation**", "[Démo]", "Mode démo", "jamais modifié",
                     "Rapport généré par CodeGuard AI"]:
        assert expected in md, expected
    assert f"{a['quality_score']:.0f}" in md.replace("\u00a0", " ") or f"{round(a['quality_score'])} / 100" in md
    assert "```python" in md and "subprocess.call(cmd, shell=True)" in md  # code original recopie


def test_markdown_distinguishes_static_findings_from_ai_suggestions(client, auth_headers, monkeypatch):
    monkeypatch.setattr(settings, "groq_api_key", "k")
    payload = {"summary": "Résumé IA.", "ai_findings": [
        {"title": "Entrée non validée", "category": "security", "severity": "high", "line_number": 8,
         "original_code": "def calc(x):", "description": "Risque.", "recommendation": "Valider.",
         "corrected_code": "return ast.literal_eval(x)", "confidence": "medium"}]}
    monkeypatch.setattr(ai_service, "call_groq", lambda m: json.dumps(payload))
    a = _analyze(client, auth_headers)
    md = client.get(f"/api/reports/{a['id']}/markdown", headers=auth_headers).text
    assert "## Résumé de l'IA" in md and "Résumé IA." in md
    assert "Suggestion de l'IA (potentielle, non confirmée par un outil statique)" in md
    assert "Outil statique (Bandit)" in md
    assert "**Code corrigé suggéré**" in md and "return ast.literal_eval(x)" in md
    assert "estimée par l'IA" in md


def test_markdown_code_fences_cannot_be_broken_by_the_code(client, auth_headers, monkeypatch):
    monkeypatch.setattr(settings, "groq_api_key", "k")
    nasty = "x = '''\n```\n# Titre injecte\n'''"
    payload = {"ai_findings": [{"title": "Test", "category": "quality", "severity": "low", "line_number": 9,
                                "original_code": "return eval(x)", "description": "d", "corrected_code": nasty}]}
    monkeypatch.setattr(ai_service, "call_groq", lambda m: json.dumps(payload))
    a = _analyze(client, auth_headers)
    md = client.get(f"/api/reports/{a['id']}/markdown", headers=auth_headers).text
    assert "````python" in md  # barriere plus longue que les ``` du code


def test_clean_code_report_has_no_findings_sections_filled(client, auth_headers, clean_code):
    a = _analyze(client, auth_headers, code=clean_code)
    md = client.get(f"/api/reports/{a['id']}/markdown", headers=auth_headers).text
    assert "Aucun problème de sécurité détecté." in md and "Aucun autre problème détecté." in md
    assert "100 / 100" in md


@pytest.mark.parametrize("name,expected", [
    ("Éric & Fils / API \"v2\"", "rapport-eric-fils-api-v2-%d.md"),
    ("../../etc/passwd", "rapport-etc-passwd-%d.md"),
    ("日本語", "rapport-%d.md"),
])
def test_download_filename_is_safe(client, auth_headers, clean_code, name, expected):
    a = _analyze(client, auth_headers, code=clean_code, project_name=name)
    disposition = client.get(f"/api/reports/{a['id']}/markdown", headers=auth_headers).headers["content-disposition"]
    assert disposition == f'attachment; filename="{expected % a["id"]}"'
    filename = disposition.split('filename="')[1].rstrip('"')
    assert filename.isascii() and "/" not in filename and '"' not in filename


def test_safe_filename_unit():
    assert report_service.safe_filename("Mon Projet !", "pdf") == "mon-projet.pdf"
    assert report_service.safe_filename("", "md") == "rapport.md"
    assert len(report_service.safe_filename("a" * 300, "md")) <= 63


# ============================================================ PDF d'analyse
def test_pdf_report_is_a_valid_pdf(client, auth_headers):
    a = _analyze(client, auth_headers, project_name="API paiement")
    res = client.get(f"/api/reports/{a['id']}/pdf", headers=auth_headers)
    assert res.status_code == 200 and res.headers["content-type"] == "application/pdf"
    assert res.headers["content-disposition"].endswith('.pdf"')
    assert res.content.startswith(b"%PDF-") and res.content.rstrip().endswith(b"%%EOF") and len(res.content) > 2000


def test_pdf_contains_the_findings_text(client, auth_headers):
    a = _analyze(client, auth_headers, project_name="API paiement")
    db, gen, analysis = _orm_analysis(a["id"])
    try:
        raw = report_service.analysis_pdf(analysis, compress=False)
    finally:
        gen.close()
    for word in [b"Rapport de revue de code", b"API paiement", b"B602", b"shell=True", b"Page 1"]:
        assert word in raw, word


def test_pdf_survives_characters_the_standard_fonts_cannot_draw(client, auth_headers):
    code = "# \u65e5\u672c\u8a9e \U0001f600 \u2192 \u2713\nprint('h\u00e9llo')\ndef f(x):\n    return eval(x)\n"
    a = _analyze(client, auth_headers, code=code, project_name="Projet \U0001f600 \u65e5\u672c")
    res = client.get(f"/api/reports/{a['id']}/pdf", headers=auth_headers)
    assert res.status_code == 200 and res.content.startswith(b"%PDF-")


def test_pdf_handles_very_long_lines_and_many_findings(client, auth_headers):
    code = "x = '" + "a" * 3000 + "'\n" + "\n".join(f"import os{i}" for i in range(3)) + "\neval('1')\n"
    a = _analyze(client, auth_headers, code=code)
    assert client.get(f"/api/reports/{a['id']}/pdf", headers=auth_headers).status_code == 200


# ============================================================ acces
def test_reports_require_auth_and_ownership(client, auth_headers, second_headers, clean_code):
    a = _analyze(client, auth_headers, code=clean_code)
    for fmt in ("markdown", "pdf"):
        assert client.get(f"/api/reports/{a['id']}/{fmt}").status_code == 401
        assert client.get(f"/api/reports/{a['id']}/{fmt}", headers=second_headers).status_code == 404
        assert client.get(f"/api/reports/999999/{fmt}", headers=auth_headers).status_code == 404


# ============================================================ rapport de Pull Request
PATCH = "@@ -1,2 +1,6 @@\n import subprocess\n \n+\n+def run(cmd):\n+    subprocess.call(cmd, shell=True)\n+\n"
PR = {
    "number": 5, "title": "Ajoute le lancement de commandes", "state": "open", "draft": False, "merged_at": None,
    "user": {"login": "octocat"}, "created_at": "2026-12-01T10:00:00Z", "updated_at": "2026-12-02T10:00:00Z",
    "html_url": "https://github.com/octocat/hello/pull/5",
    "head": {"ref": "feature/run", "sha": "abc123"}, "base": {"ref": "main"},
    "changed_files": 3, "additions": 20, "deletions": 1,
}


@pytest.fixture()
def review(client, auth_headers, monkeypatch):
    fake = FakeGitHub()
    fake.pull_detail = PR
    fake.files = {"src/auth.py": VULN.encode()}
    fake.pr_files = [
        {"filename": "src/auth.py", "status": "modified", "additions": 4, "deletions": 0, "changes": 4, "patch": PATCH},
        {"filename": "README.md", "status": "modified", "additions": 1, "deletions": 0, "changes": 1},
    ]
    monkeypatch.setattr(github_service, "HTTP_TRANSPORT", httpx.MockTransport(fake))
    client.post("/api/github/connect", json={"token": TOKEN}, headers=auth_headers)
    res = client.post("/api/github/pull-requests/octocat/hello/5/review", json={}, headers=auth_headers)
    assert res.status_code == 201, res.text
    return res.json()


def test_review_markdown_report(client, auth_headers, review):
    res = client.get(f"/api/reports/pull-requests/{review['id']}/markdown", headers=auth_headers)
    assert res.status_code == 200
    assert res.headers["content-disposition"] == 'attachment; filename="revue-octocat-hello-pr-5.md"'
    md = res.text
    assert md.startswith("# Rapport de revue de Pull Request")
    for expected in ["octocat/hello #5", "Ajoute le lancement de commandes", "octocat", "feature/run vers main",
                     "À examiner en priorité", "### src/auth.py", "B602", "Sur une ligne ajoutée par la PR** : oui",
                     "Autres remarques sur ce fichier", "README.md : ignoré", "lignes ajoutées par la Pull Request",
                     "```python"]:
        assert expected in md, expected
    assert TOKEN not in md


def test_review_pdf_report(client, auth_headers, review):
    res = client.get(f"/api/reports/pull-requests/{review['id']}/pdf", headers=auth_headers)
    assert res.status_code == 200 and res.content.startswith(b"%PDF-")
    assert res.headers["content-disposition"] == 'attachment; filename="revue-octocat-hello-pr-5.pdf"'


def test_review_reports_require_ownership(client, auth_headers, second_headers, review):
    for fmt in ("markdown", "pdf"):
        assert client.get(f"/api/reports/pull-requests/{review['id']}/{fmt}").status_code == 401
        assert client.get(f"/api/reports/pull-requests/{review['id']}/{fmt}", headers=second_headers).status_code == 404
        assert client.get(f"/api/reports/pull-requests/999/{fmt}", headers=auth_headers).status_code == 404
