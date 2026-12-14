import json

import httpx
import pytest

from app.core.config import settings
from app.services import ai_service, github_service
from app.services.github_service import added_lines_from_patch
from fakes import VULN, FakeGitHub

TOKEN = "github_pat_" + "A1b2C3d4E5" * 4

# VULN (lignes): 1 import subprocess | 4 def run | 5 subprocess.call(shell=True) | 8 def calc | 9 return eval(x)
PR = {
    "number": 5, "title": "Ajoute le lancement de commandes", "state": "open", "draft": False, "merged_at": None,
    "user": {"login": "octocat"}, "created_at": "2026-12-01T10:00:00Z", "updated_at": "2026-12-02T10:00:00Z",
    "html_url": "https://github.com/octocat/hello/pull/5",
    "head": {"ref": "feature/run", "sha": "abc123"}, "base": {"ref": "main"},
    "changed_files": 4, "additions": 20, "deletions": 1,
}
# La PR ajoute les lignes 3 a 6 (dont `subprocess.call(...)` en ligne 5)
PATCH = "@@ -1,2 +1,6 @@\n import subprocess\n \n+\n+def run(cmd):\n+    subprocess.call(cmd, shell=True)\n+\n"


def _file(name, status="modified", patch=PATCH):
    f = {"filename": name, "status": status, "additions": 4, "deletions": 0, "changes": 4}
    if patch is not None:
        f["patch"] = patch
    return f


@pytest.fixture()
def gh(monkeypatch):
    fake = FakeGitHub()
    fake.pull_detail = PR
    fake.files = {"src/auth.py": VULN.encode(), "src/clean.py": b"x = 1\n", "web/app.ts": b"const a = 1;\n"}
    monkeypatch.setattr(github_service, "HTTP_TRANSPORT", httpx.MockTransport(fake))
    return fake


@pytest.fixture()
def connected(client, auth_headers, gh):
    assert client.post("/api/github/connect", json={"token": TOKEN}, headers=auth_headers).status_code == 200
    return auth_headers


def _review(client, headers, **body):
    return client.post("/api/github/pull-requests/octocat/hello/5/review", json=body, headers=headers)


# ----------------------------------------------------------------------------- diff
def test_added_lines_from_patch_basic():
    assert added_lines_from_patch(PATCH) == {3, 4, 5, 6}


def test_added_lines_handles_multiple_hunks_deletions_and_markers():
    patch = (
        "@@ -1,3 +1,3 @@\n a\n-b\n+B\n c\n"
        "@@ -10,2 +10,4 @@\n d\n+e\n+f\n g\n"
        "\\ No newline at end of file\n"
    )
    assert added_lines_from_patch(patch) == {2, 11, 12}


@pytest.mark.parametrize("patch", [None, "", "pas un diff"])
def test_added_lines_empty_or_invalid(patch):
    assert added_lines_from_patch(patch) == set()


# ----------------------------------------------------------------------------- revue
def test_review_requires_auth_and_connection(client, auth_headers, gh):
    assert client.post("/api/github/pull-requests/octocat/hello/5/review", json={}).status_code == 401
    res = _review(client, auth_headers)
    assert res.status_code == 409 and res.json()["code"] == "not_connected"


def test_review_marks_lines_added_by_the_pr(client, connected, gh):
    gh.pr_files = [_file("src/auth.py"), _file("README.md"), _file("old.py", status="removed")]
    res = _review(client, connected)
    assert res.status_code == 201, res.text
    body = res.json()

    assert body["repository"] == "octocat/hello" and body["pull_request"]["number"] == 5
    assert body["ai_mode"] == "demo"
    by_name = {f["filename"]: f for f in body["files"]}
    assert by_name["src/auth.py"]["outcome"] == "analyzed"
    assert by_name["README.md"]["outcome"] == "skipped" and "non analysé" in by_name["README.md"]["reason"]
    assert by_name["old.py"]["outcome"] == "skipped" and "supprimé" in by_name["old.py"]["reason"]
    assert body["totals"]["files_analyzed"] == 1 and body["totals"]["files_skipped"] == 2

    findings = {f["rule_id"]: f for f in by_name["src/auth.py"]["findings"]}
    assert findings["B602"]["in_diff"] is True and findings["B602"]["line_number"] == 5  # ligne ajoutee
    assert findings["B307"]["in_diff"] is False and findings["B307"]["line_number"] == 9  # deja la avant
    assert findings["B404"]["in_diff"] is False and findings["B404"]["line_number"] == 1
    assert by_name["src/auth.py"]["issues_in_diff"] == 1 and body["totals"]["issues_in_diff"] == 1
    assert body["totals"]["severity_in_diff"] == {"Critical": 0, "High": 1, "Medium": 0, "Low": 0}
    assert body["needs_attention"] is True  # un probleme "Eleve" sur une ligne ajoutee
    assert [f["in_diff"] for f in by_name["src/auth.py"]["findings"]][0] is True  # les "in_diff" d'abord
    assert any("lignes ajoutées" in n for n in body["notices"])
    assert TOKEN not in json.dumps(body)


def test_review_fetches_files_at_the_head_commit(client, connected, gh):
    gh.pr_files = [_file("src/auth.py")]
    _review(client, connected)
    req = [r for r in gh.requests if "/contents/" in r.url.path][0]
    assert req.url.params["ref"] == "abc123"
    assert req.headers["authorization"] == f"Bearer {TOKEN}"


def test_review_creates_linked_analyses(client, connected, gh):
    gh.pr_files = [_file("src/auth.py")]
    body = _review(client, connected).json()
    analysis_id = body["files"][0]["analysis_id"]
    detail = client.get(f"/api/analysis/{analysis_id}", headers=connected).json()
    assert detail["source_type"] == "github_pr" and detail["source_code"] == VULN
    assert detail["project_name"] == "octocat/hello#5:src/auth.py"
    assert body["files"][0]["total_issues"] == detail["total_issues"]


def test_clean_pr_does_not_need_attention(client, connected, gh):
    gh.pr_files = [_file("src/clean.py", patch="@@ -0,0 +1 @@\n+x = 1")]
    body = _review(client, connected).json()
    assert body["needs_attention"] is False and body["totals"]["total_issues"] == 0
    assert body["files"][0]["quality_score"] == 100


def test_issues_only_outside_the_diff_do_not_need_attention(client, connected, gh):
    # La PR n'ajoute que la ligne 2 (vide): les problemes du fichier sont tous "anciens"
    gh.pr_files = [_file("src/auth.py", patch="@@ -1,2 +1,2 @@\n import subprocess\n+")]
    body = _review(client, connected).json()
    assert body["totals"]["total_issues"] > 0 and body["totals"]["issues_in_diff"] == 0
    assert body["needs_attention"] is False


def test_missing_patch_is_reported_not_guessed(client, connected, gh):
    gh.pr_files = [_file("src/auth.py", patch=None)]
    body = _review(client, connected).json()
    f = body["files"][0]
    assert f["diff_available"] is False and f["issues_in_diff"] == 0
    assert any("diff de certains fichiers est indisponible" in n for n in body["notices"])


def test_review_is_capped_and_reports_what_was_skipped(client, connected, gh, monkeypatch):
    monkeypatch.setattr(settings, "github_review_max_files", 1)
    gh.pr_files = [_file("src/auth.py"), _file("src/clean.py")]
    body = _review(client, connected).json()
    assert body["totals"]["files_analyzed"] == 1
    skipped = [f for f in body["files"] if f["outcome"] == "skipped"]
    assert skipped[0]["filename"] == "src/clean.py" and "Limite" in skipped[0]["reason"]
    assert any("ignorés" in n for n in body["notices"])


def test_one_failing_file_does_not_break_the_review(client, connected, gh):
    gh.pr_files = [_file("src/auth.py"), _file("src/missing.py")]
    body = _review(client, connected).json()
    out = {f["filename"]: f for f in body["files"]}
    assert out["src/auth.py"]["outcome"] == "analyzed"
    assert out["src/missing.py"]["outcome"] == "failed" and out["src/missing.py"]["reason"]
    assert body["totals"]["files_failed"] == 1


def test_binary_file_is_skipped_with_a_reason(client, connected, gh):
    gh.files["src/bin.py"] = b"\x00\x01binary"
    gh.pr_files = [_file("src/bin.py")]
    f = _review(client, connected).json()["files"][0]
    assert f["outcome"] == "skipped" and "binaire" in f["reason"]


def test_typescript_needs_ai_in_demo_mode(client, connected, gh):
    gh.pr_files = [_file("web/app.ts")]
    f = _review(client, connected).json()["files"][0]
    assert f["outcome"] == "skipped" and "GROQ_API_KEY" in f["reason"]
    assert [r for r in gh.requests if "/contents/" in r.url.path] == []  # pas meme telecharge


def test_typescript_is_analyzed_by_ai_when_available(client, connected, gh, monkeypatch):
    monkeypatch.setattr(settings, "groq_api_key", "k")
    payload = {"ai_findings": [{"title": "Constante inutile", "category": "quality", "severity": "low",
                                "line_number": 1, "original_code": "const a = 1;", "description": "x"}]}
    monkeypatch.setattr(ai_service, "call_groq", lambda m: json.dumps(payload))
    gh.pr_files = [_file("web/app.ts", patch="@@ -0,0 +1 @@\n+const a = 1;")]
    body = _review(client, connected).json()
    f = body["files"][0]
    assert body["ai_mode"] == "live" and f["outcome"] == "analyzed"
    assert f["findings"][0]["source"] == "ai" and f["findings"][0]["in_diff"] is True


# ----------------------------------------------------------------------------- consentement
def test_private_repo_needs_consent_before_any_download(client, connected, gh, monkeypatch):
    gh.private = True
    monkeypatch.setattr(settings, "groq_api_key", "k")
    called = []
    monkeypatch.setattr(ai_service, "call_groq", lambda m: called.append(1) or "{}")
    gh.pr_files = [_file("src/auth.py")]
    res = _review(client, connected)
    assert res.status_code == 409 and res.json()["code"] == "consent_required"
    assert called == []
    assert [r for r in gh.requests if "/contents/" in r.url.path] == []  # rien n'a ete telecharge
    assert client.get("/api/github/reviews", headers=connected).json() == []


def test_private_repo_with_consent_or_without_ai(client, connected, gh, monkeypatch):
    gh.private = True
    monkeypatch.setattr(settings, "groq_api_key", "k")
    called = []
    monkeypatch.setattr(ai_service, "call_groq", lambda m: called.append(1) or json.dumps({"summary": "ok"}))
    gh.pr_files = [_file("src/auth.py")]
    assert _review(client, connected, use_ai=False).status_code == 201 and called == []
    assert _review(client, connected, consent_external_ai=True).status_code == 201 and called == [1]


# ----------------------------------------------------------------------------- quota
def test_each_analyzed_file_costs_one_analysis_of_the_quota(client, connected, gh, monkeypatch):
    monkeypatch.setattr(settings, "analysis_rate_limit", 3)
    gh.pr_files = [_file("src/auth.py"), _file("src/clean.py"), _file("web/app.ts")]
    gh.files["web/app.ts"] = b"x = 1\n"
    res = _review(client, connected, use_ai=False)
    assert res.status_code == 201  # le fichier .ts est ignore, 2 fichiers coutent 2
    # 2 analyses consommees: il en reste 1
    r1 = client.post("/api/analysis/code", json={"code": "x = 1\n", "language": "python"}, headers=connected)
    r2 = client.post("/api/analysis/code", json={"code": "x = 1\n", "language": "python"}, headers=connected)
    assert r1.status_code == 201 and r2.status_code == 429


def test_review_refused_when_quota_is_too_small(client, connected, gh, monkeypatch):
    monkeypatch.setattr(settings, "analysis_rate_limit", 2)
    gh.pr_files = [_file("src/auth.py"), _file("src/clean.py"), _file("src/clean.py")]
    gh.pr_files[2] = _file("src/other.py")
    gh.files["src/other.py"] = b"y = 2\n"
    res = _review(client, connected, use_ai=False)
    assert res.status_code == 429 and "Retry-After" in res.headers
    assert [r for r in gh.requests if "/contents/" in r.url.path] == []
    assert client.get("/api/github/reviews", headers=connected).json() == []


# ----------------------------------------------------------------------------- historique des revues
def test_reviews_can_be_listed_reopened_and_deleted(client, connected, gh):
    gh.pr_files = [_file("src/auth.py")]
    created = _review(client, connected).json()
    listing = client.get("/api/github/reviews", headers=connected).json()
    assert len(listing) == 1
    item = listing[0]
    assert item["id"] == created["id"] and item["pr_number"] == 5 and item["repository"] == "octocat/hello"
    assert item["issues_in_diff"] == 1 and item["files_analyzed"] == 1 and item["head_sha"] == "abc123"
    assert "findings" not in item

    reopened = client.get(f"/api/github/reviews/{created['id']}", headers=connected).json()
    assert reopened == json.loads(json.dumps(created))  # identique a la reponse d'origine

    assert client.delete(f"/api/github/reviews/{created['id']}", headers=connected).status_code == 204
    assert client.get(f"/api/github/reviews/{created['id']}", headers=connected).status_code == 404


def test_reviews_are_private_to_their_owner(client, connected, second_headers, gh):
    gh.pr_files = [_file("src/auth.py")]
    created = _review(client, connected).json()
    assert client.get("/api/github/reviews", headers=second_headers).json() == []
    assert client.get(f"/api/github/reviews/{created['id']}", headers=second_headers).status_code == 404
    assert client.delete(f"/api/github/reviews/{created['id']}", headers=second_headers).status_code == 404


def test_review_of_unknown_pull_request(client, connected):
    res = client.post("/api/github/pull-requests/octocat/hello/999/review", json={}, headers=connected)
    assert res.status_code == 404 and res.json()["code"] == "not_found"


def test_review_validates_pull_number(client, connected):
    assert client.post("/api/github/pull-requests/octocat/hello/0/review", json={}, headers=connected).status_code == 422
