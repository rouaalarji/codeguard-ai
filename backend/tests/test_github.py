import json

import httpx
import pytest
from cryptography.fernet import Fernet

from app.core.config import settings
from app.database.connection import get_db
from app.main import app
from app.models.github_connection import GitHubConnection
from app.services import ai_service, github_service
from app.services.crypto import decrypt_token

TOKEN = "github_pat_" + "A1b2C3d4E5" * 4  # faux token: respecte seulement le format
OTHER_TOKEN = "ghp_" + "Z9y8X7w6V5" * 4

VULN = (
    'import subprocess\n\n\ndef run(cmd):\n    subprocess.call(cmd, shell=True)\n\n\n'
    'def calc(x):\n    return eval(x)\n'
)


class FakeGitHub:
    """Faux serveur GitHub (httpx.MockTransport). Chaque test modifie ses attributs."""

    def __init__(self):
        self.requests: list[httpx.Request] = []
        self.force_status: int | None = None
        self.force_headers: dict = {}
        self.scopes = ""
        self.login = "octocat"
        self.private = False
        self.repos = [
            {"full_name": "octocat/hello", "name": "hello", "owner": {"login": "octocat"}, "private": False,
             "fork": False, "archived": False, "description": "Demo", "language": "Python",
             "default_branch": "main", "updated_at": "2026-12-01T10:00:00Z",
             "html_url": "https://github.com/octocat/hello"},
        ]
        self.repos_next = False
        self.tree = {"truncated": False, "tree": []}
        self.files: dict[str, bytes] = {"app.py": VULN.encode()}
        self.pulls = []
        self.pull_detail = {}
        self.pr_files: list[dict] = []
        self.pr_files_next = False

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        if self.force_status:
            return httpx.Response(self.force_status, json={"message": "forced"}, headers=self.force_headers)
        path = request.url.path
        if path == "/user":
            return httpx.Response(200, json={"login": self.login}, headers={"x-oauth-scopes": self.scopes})
        if path == "/user/repos":
            headers = {"link": '<https://api.github.com/user/repos?page=2>; rel="next"'} if self.repos_next else {}
            return httpx.Response(200, json=self.repos, headers=headers)
        if path == "/repos/octocat/hello":
            return httpx.Response(200, json={"private": self.private, "default_branch": "main"})
        if path == "/repos/octocat/hello/git/trees/HEAD":
            return httpx.Response(200, json=self.tree)
        if path.startswith("/repos/octocat/hello/contents/"):
            name = path.removeprefix("/repos/octocat/hello/contents/")
            if name in self.files:
                return httpx.Response(200, content=self.files[name])
            return httpx.Response(404, json={"message": "Not Found"})
        if path == "/repos/octocat/hello/pulls":
            return httpx.Response(200, json=self.pulls)
        if path == "/repos/octocat/hello/pulls/5":
            return httpx.Response(200, json=self.pull_detail)
        if path == "/repos/octocat/hello/pulls/5/files":
            headers = {"link": '<x>; rel="next"'} if self.pr_files_next else {}
            return httpx.Response(200, json=self.pr_files, headers=headers)
        return httpx.Response(404, json={"message": "Not Found"})


@pytest.fixture()
def gh(monkeypatch):
    fake = FakeGitHub()
    monkeypatch.setattr(github_service, "HTTP_TRANSPORT", httpx.MockTransport(fake))
    return fake


def _connect(client, headers, token=TOKEN):
    return client.post("/api/github/connect", json={"token": token}, headers=headers)


@pytest.fixture()
def connected(client, auth_headers, gh):
    assert _connect(client, auth_headers).status_code == 200
    return auth_headers


def _db_rows():
    gen = app.dependency_overrides[get_db]()
    db = next(gen)
    try:
        return db.query(GitHubConnection).all()
    finally:
        gen.close()


# ===================================================================== Jour 15: connexion
def test_connect_requires_auth(client):
    assert client.post("/api/github/connect", json={"token": TOKEN}).status_code == 401
    assert client.get("/api/github/status").status_code == 401
    assert client.get("/api/github/repositories").status_code == 401


def test_connect_ok_never_returns_token_and_stores_encrypted(client, auth_headers, gh):
    res = _connect(client, auth_headers)
    assert res.status_code == 200
    body = res.json()
    assert body["connected"] is True and body["github_username"] == "octocat"
    assert TOKEN not in res.text
    rows = _db_rows()
    assert len(rows) == 1 and rows[0].github_username == "octocat"
    assert rows[0].encrypted_access_token != TOKEN and TOKEN not in rows[0].encrypted_access_token
    assert decrypt_token(rows[0].encrypted_access_token) == TOKEN
    assert gh.requests[0].headers["authorization"] == f"Bearer {TOKEN}"


def test_explicit_encryption_key_is_used(client, auth_headers, gh, monkeypatch):
    key = Fernet.generate_key().decode()
    monkeypatch.setattr(settings, "github_token_encryption_key", key)
    _connect(client, auth_headers)
    assert Fernet(key.encode()).decrypt(_db_rows()[0].encrypted_access_token.encode()).decode() == TOKEN


def test_invalid_server_encryption_key_is_reported(client, auth_headers, gh, monkeypatch):
    monkeypatch.setattr(settings, "github_token_encryption_key", "pas-une-cle-fernet")
    res = _connect(client, auth_headers)
    assert res.status_code == 500 and res.json()["code"] == "server_config"
    assert _db_rows() == []


def test_connect_rejected_token_is_400_not_401_and_not_stored(client, auth_headers, gh):
    gh.force_status = 401
    res = _connect(client, auth_headers)
    assert res.status_code == 400 and res.json()["code"] == "token_rejected"
    assert _db_rows() == []


@pytest.mark.parametrize("bad", ["", "court", "a b " * 10, "ghp_" + "é" * 30, "x" * 300])
def test_connect_validates_token_format(client, auth_headers, gh, bad):
    assert _connect(client, auth_headers, token=bad).status_code == 422
    assert gh.requests == []  # rien n'est envoye a GitHub


def test_validation_error_does_not_echo_the_token(client, auth_headers, gh):
    bad = "ghp_" + "é" * 30
    res = _connect(client, auth_headers, token=bad)
    assert bad not in res.text


def test_classic_token_with_write_scope_gets_a_warning(client, auth_headers, gh):
    gh.scopes = "repo, read:user"
    res = _connect(client, auth_headers, token=OTHER_TOKEN)
    assert res.status_code == 200
    assert any("droits trop larges" in w for w in res.json()["warnings"])


def test_read_only_classic_token_has_no_warning(client, auth_headers, gh):
    gh.scopes = "read:user"
    assert _connect(client, auth_headers, token=OTHER_TOKEN).json()["warnings"] == []


def test_reconnect_replaces_the_existing_connection(client, auth_headers, gh):
    _connect(client, auth_headers)
    gh.login = "autre-compte"
    _connect(client, auth_headers, token=OTHER_TOKEN)
    rows = _db_rows()
    assert len(rows) == 1 and rows[0].github_username == "autre-compte"
    assert decrypt_token(rows[0].encrypted_access_token) == OTHER_TOKEN


def test_status_and_disconnect(client, auth_headers, gh):
    assert client.get("/api/github/status", headers=auth_headers).json() == {
        "connected": False, "github_username": None, "connected_at": None, "warnings": []}
    _connect(client, auth_headers)
    status = client.get("/api/github/status", headers=auth_headers).json()
    assert status["connected"] is True and status["github_username"] == "octocat"
    assert TOKEN not in json.dumps(status)
    assert client.delete("/api/github/connection", headers=auth_headers).status_code == 204
    assert client.delete("/api/github/connection", headers=auth_headers).status_code == 204  # idempotent
    assert client.get("/api/github/status", headers=auth_headers).json()["connected"] is False
    assert _db_rows() == []


def test_each_user_has_their_own_connection(client, auth_headers, second_headers, gh):
    _connect(client, auth_headers)
    assert client.get("/api/github/status", headers=second_headers).json()["connected"] is False
    assert client.get("/api/github/repositories", headers=second_headers).status_code == 409


def test_connect_attempts_are_rate_limited(client, auth_headers, gh):
    gh.force_status = 401
    codes = [_connect(client, auth_headers).status_code for _ in range(6)]
    assert codes[:5] == [400] * 5 and codes[5] == 429


# ===================================================================== Jour 16: depots / fichiers
def test_repositories_require_a_connection(client, auth_headers, gh):
    res = client.get("/api/github/repositories", headers=auth_headers)
    assert res.status_code == 409 and res.json()["code"] == "not_connected"


def test_list_repositories(client, connected, gh):
    gh.repos_next = True
    res = client.get("/api/github/repositories?page=1&per_page=30", headers=connected)
    assert res.status_code == 200
    body = res.json()
    assert body["has_next"] is True and body["page"] == 1
    repo = body["items"][0]
    assert repo["full_name"] == "octocat/hello" and repo["owner"] == "octocat" and repo["private"] is False
    assert TOKEN not in res.text
    sent = [r for r in gh.requests if r.url.path == "/user/repos"][0]
    assert sent.headers["authorization"] == f"Bearer {TOKEN}"  # le token dechiffre est bien utilise


@pytest.mark.parametrize(
    "status,headers,expected_status,expected_code",
    [
        (401, {}, 409, "token_invalid"),  # JAMAIS 401: le frontend deconnecterait l'utilisateur
        (403, {"x-ratelimit-remaining": "0"}, 429, "rate_limited"),
        (403, {}, 403, "forbidden"),
        (404, {}, 404, "not_found"),
        (500, {}, 502, "upstream_error"),
    ],
)
def test_github_errors_are_mapped(client, connected, gh, status, headers, expected_status, expected_code):
    gh.force_status, gh.force_headers = status, headers
    res = client.get("/api/github/repositories", headers=connected)
    assert res.status_code == expected_status and res.json()["code"] == expected_code
    assert TOKEN not in res.text


def test_network_failure_is_a_502(client, connected, monkeypatch):
    def boom(request):
        raise httpx.ConnectError("down")

    monkeypatch.setattr(github_service, "HTTP_TRANSPORT", httpx.MockTransport(boom))
    res = client.get("/api/github/repositories", headers=connected)
    assert res.status_code == 502 and res.json()["code"] == "network_error"


def test_unreadable_token_asks_to_reconnect(client, connected, monkeypatch):
    monkeypatch.setattr(settings, "github_token_encryption_key", Fernet.generate_key().decode())
    res = client.get("/api/github/repositories", headers=connected)
    assert res.status_code == 409 and res.json()["code"] == "token_unreadable"


def test_list_files_filters_noise(client, connected, gh):
    big = settings.max_code_size_bytes + 1
    gh.tree = {"truncated": True, "tree": [
        {"path": "src/b.py", "type": "blob", "size": 120, "sha": "s1"},
        {"path": "src/a.ts", "type": "blob", "size": 90, "sha": "s2"},
        {"path": "Main.java", "type": "blob", "size": 10, "sha": "s3"},
        {"path": "node_modules/lib/index.js", "type": "blob", "size": 50, "sha": "x"},
        {"path": "web/dist/app.js", "type": "blob", "size": 50, "sha": "x"},
        {"path": "web/app.min.js", "type": "blob", "size": 50, "sha": "x"},
        {"path": "types/index.d.ts", "type": "blob", "size": 50, "sha": "x"},
        {"path": "README.md", "type": "blob", "size": 50, "sha": "x"},
        {"path": "image.png", "type": "blob", "size": 50, "sha": "x"},
        {"path": "huge.py", "type": "blob", "size": big, "sha": "x"},
        {"path": "empty.py", "type": "blob", "size": 0, "sha": "x"},
        {"path": "src", "type": "tree", "sha": "x"},
    ]}
    res = client.get("/api/github/repositories/octocat/hello/files", headers=connected)
    assert res.status_code == 200
    body = res.json()
    assert [f["path"] for f in body["files"]] == ["Main.java", "src/a.ts", "src/b.py"]
    assert {f["path"]: f["language"] for f in body["files"]}["src/a.ts"] == "typescript"
    assert body["truncated"] is True and body["ref"] == "HEAD" and body["repository"] == "octocat/hello"


@pytest.mark.parametrize(
    "url",
    [
        "/api/github/repositories/bad%20owner/hello/files",
        "/api/github/repositories/-bad/hello/files",
        "/api/github/repositories/octocat/he%20llo/files",
        "/api/github/repositories/octocat/hello/files?ref=../secret",
        "/api/github/repositories/octocat/hello/files?ref=a%20b",
    ],
)
def test_github_path_parameters_are_validated(client, connected, gh, url):
    before = len(gh.requests)
    assert client.get(url, headers=connected).status_code in (400, 422)
    assert len(gh.requests) == before  # aucune requete GitHub n'est partie


def _analyze(client, headers, **body):
    payload = {"path": "app.py", **body}
    return client.post("/api/github/repositories/octocat/hello/analyze", json=payload, headers=headers)


def test_analyze_public_file_in_demo_mode(client, connected, gh):
    res = _analyze(client, connected)
    assert res.status_code == 201
    body = res.json()
    assert body["project_name"] == "octocat/hello:app.py" and body["source_type"] == "github_file"
    assert body["language"] == "python" and body["ai_mode"] == "demo"
    assert {"B602", "B307"} <= {f["rule_id"] for f in body["findings"]}
    assert TOKEN not in res.text
    saved = client.get(f"/api/analysis/{body['id']}", headers=connected).json()
    assert saved["source_code"] == VULN


def test_private_repo_requires_consent_before_sending_code_to_ai(client, connected, gh, monkeypatch):
    gh.private = True
    monkeypatch.setattr(settings, "groq_api_key", "k")
    called = []
    monkeypatch.setattr(ai_service, "call_groq", lambda m: called.append(1) or "{}")
    res = _analyze(client, connected)
    assert res.status_code == 409 and res.json()["code"] == "consent_required"
    assert called == []  # le code n'a PAS ete envoye a l'IA
    assert client.get("/api/analysis", headers=connected).json() == []  # rien n'est enregistre
    assert [r for r in gh.requests if r.url.path.startswith("/repos/octocat/hello/contents/")] == []


def test_private_repo_with_consent_sends_code_to_ai(client, connected, gh, monkeypatch):
    gh.private = True
    monkeypatch.setattr(settings, "groq_api_key", "k")
    called = []
    monkeypatch.setattr(ai_service, "call_groq", lambda m: called.append(1) or json.dumps({"summary": "ok"}))
    res = _analyze(client, connected, consent_external_ai=True)
    assert res.status_code == 201 and res.json()["ai_mode"] == "live" and called == [1]


def test_private_repo_without_ai_needs_no_consent(client, connected, gh, monkeypatch):
    gh.private = True
    monkeypatch.setattr(settings, "groq_api_key", "k")
    monkeypatch.setattr(ai_service, "call_groq", lambda m: pytest.fail("l'IA ne doit pas etre appelee"))
    res = _analyze(client, connected, use_ai=False)
    assert res.status_code == 201 and res.json()["ai_mode"] == "disabled"


def test_private_repo_in_demo_mode_needs_no_consent(client, connected, gh):
    gh.private = True  # pas de cle IA: aucun code ne quitte le serveur
    assert _analyze(client, connected).status_code == 201


def test_analyze_rejects_bad_paths_and_types(client, connected, gh):
    assert _analyze(client, connected, path="../../etc/passwd.py").status_code == 400
    assert _analyze(client, connected, path="/abs/app.py").status_code == 400
    assert _analyze(client, connected, path="a//b.py").status_code == 400
    assert _analyze(client, connected, path="a\\b.py").status_code == 400
    assert _analyze(client, connected, path="README.md").status_code == 415
    assert _analyze(client, connected, ref="../x").status_code == 400
    assert [r for r in gh.requests if "/contents/" in r.url.path] == []


def test_analyze_missing_file_is_404(client, connected):
    res = _analyze(client, connected, path="nope.py")
    assert res.status_code == 404 and res.json()["code"] == "not_found"


def test_analyze_too_large_file_is_413(client, connected, gh, monkeypatch):
    monkeypatch.setattr(settings, "max_code_size_bytes", 100)
    gh.files["app.py"] = b"x = 1\n" * 100
    assert _analyze(client, connected).status_code == 413


def test_analyze_binary_file_is_415(client, connected, gh):
    gh.files["app.py"] = b"\x00\x01\x02binary"
    assert _analyze(client, connected).status_code == 415


def test_analyze_uses_ref_and_quotes_path(client, connected, gh):
    gh.files["src/my app.py"] = b"x = 1\n"
    res = _analyze(client, connected, path="src/my app.py", ref="feature/x")
    assert res.status_code == 201
    req = [r for r in gh.requests if "/contents/" in r.url.path][0]
    assert req.url.path.endswith("/src/my%20app.py") or req.url.path.endswith("/src/my app.py")
    assert req.url.params["ref"] == "feature/x"
    assert req.headers["accept"] == "application/vnd.github.raw+json"


# ===================================================================== Jour 17: Pull Requests
PR = {
    "number": 5, "title": "Ajoute le login", "state": "open", "draft": False, "merged_at": None,
    "user": {"login": "octocat"}, "created_at": "2026-12-01T10:00:00Z", "updated_at": "2026-12-02T10:00:00Z",
    "html_url": "https://github.com/octocat/hello/pull/5",
    "head": {"ref": "feature/login", "sha": "abc123"}, "base": {"ref": "main"},
}


def test_list_pull_requests(client, connected, gh):
    gh.pulls = [PR, {**PR, "number": 4, "state": "closed", "merged_at": "2026-11-30T10:00:00Z", "draft": True}]
    res = client.get("/api/github/pull-requests/octocat/hello?state=all", headers=connected)
    assert res.status_code == 200
    items = res.json()["items"]
    assert [p["number"] for p in items] == [5, 4]
    assert items[0]["author"] == "octocat" and items[0]["head_ref"] == "feature/login"
    assert items[0]["head_sha"] == "abc123" and items[0]["merged"] is False
    assert items[1]["merged"] is True and items[1]["draft"] is True
    sent = [r for r in gh.requests if r.url.path.endswith("/pulls")][0]
    assert sent.url.params["state"] == "all"


def test_list_pull_requests_validates_state(client, connected):
    assert client.get("/api/github/pull-requests/octocat/hello?state=hack", headers=connected).status_code == 422


def test_pull_request_files_and_analyzable_flags(client, connected, gh):
    gh.pull_detail = {**PR, "changed_files": 5, "additions": 40, "deletions": 3}
    gh.pr_files = [
        {"filename": "src/auth.py", "status": "modified", "additions": 10, "deletions": 2, "changes": 12, "patch": "@@ -1 +1 @@\n-a\n+b"},
        {"filename": "src/new.ts", "status": "added", "additions": 20, "deletions": 0, "changes": 20, "patch": "@@ -0,0 +1 @@\n+x"},
        {"filename": "src/old.py", "status": "removed", "additions": 0, "deletions": 9, "changes": 9},
        {"filename": "README.md", "status": "modified", "additions": 1, "deletions": 1, "changes": 2},
        {"filename": "src/renamed.java", "previous_filename": "src/Old.java", "status": "renamed", "additions": 0, "deletions": 0, "changes": 0},
    ]
    res = client.get("/api/github/pull-requests/octocat/hello/5/files", headers=connected)
    assert res.status_code == 200
    body = res.json()
    assert body["pull_request"]["title"] == "Ajoute le login" and body["pull_request"]["head_sha"] == "abc123"
    assert (body["changed_files"], body["additions"], body["deletions"]) == (5, 40, 3)
    flags = {f["filename"]: f["analyzable"] for f in body["files"]}
    assert flags == {"src/auth.py": True, "src/new.ts": True, "src/old.py": False,
                     "README.md": False, "src/renamed.java": True}
    assert all(f["patch"] is None for f in body["files"])  # pas de diff par defaut
    java = next(f for f in body["files"] if f["filename"].endswith(".java"))
    assert java["previous_filename"] == "src/Old.java" and java["language"] == "java"


def test_pull_request_files_with_patch(client, connected, gh):
    gh.pull_detail = PR
    gh.pr_files = [
        {"filename": "a.py", "status": "modified", "additions": 1, "deletions": 1, "changes": 2, "patch": "@@ diff"},
        {"filename": "big.py", "status": "modified", "additions": 1, "deletions": 1, "changes": 2,
         "patch": "x" * (github_service.MAX_PATCH_CHARS + 1)},
    ]
    body = client.get("/api/github/pull-requests/octocat/hello/5/files?include_patch=true", headers=connected).json()
    assert body["files"][0]["patch"] == "@@ diff" and body["files"][0]["patch_too_large"] is False
    assert body["files"][1]["patch"] is None and body["files"][1]["patch_too_large"] is True


def test_pull_request_files_truncated_when_too_many(client, connected, gh, monkeypatch):
    monkeypatch.setattr(settings, "github_max_pr_files", 2)
    gh.pull_detail = PR
    gh.pr_files = [{"filename": f"f{i}.py", "status": "added", "additions": 1, "deletions": 0, "changes": 1} for i in range(3)]
    body = client.get("/api/github/pull-requests/octocat/hello/5/files", headers=connected).json()
    assert len(body["files"]) == 2 and body["truncated"] is True


def test_pull_request_not_found_and_bad_number(client, connected):
    assert client.get("/api/github/pull-requests/octocat/hello/999/files", headers=connected).status_code == 404
    assert client.get("/api/github/pull-requests/octocat/hello/0/files", headers=connected).status_code == 422
    assert client.get("/api/github/pull-requests/octocat/hello/abc/files", headers=connected).status_code == 422


def test_github_calls_are_rate_limited_per_user(client, connected, gh, monkeypatch):
    monkeypatch.setattr(settings, "github_rate_limit", 2)
    assert client.get("/api/github/repositories", headers=connected).status_code == 200
    assert client.get("/api/github/repositories", headers=connected).status_code == 200
    third = client.get("/api/github/repositories", headers=connected)
    assert third.status_code == 429 and "Retry-After" in third.headers
