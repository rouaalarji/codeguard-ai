import json

from app.core.config import settings
from app.services import ai_service


def _post_code(client, headers, code, **extra):
    body = {"code": code, "language": "python", **extra}
    return client.post("/api/analysis/code", json=body, headers=headers)


def _fake_ai(monkeypatch, payload):
    monkeypatch.setattr(settings, "groq_api_key", "test-key")
    monkeypatch.setattr(ai_service, "call_groq", lambda messages: json.dumps(payload))


# ------------------------------------------------------------------ mode demo
def test_demo_mode_uses_real_static_tools_and_predefined_recommendations(
    client, auth_headers, vulnerable_code
):
    res = _post_code(client, auth_headers, vulnerable_code, project_name="Mon projet")
    assert res.status_code == 201
    body = res.json()
    assert body["ai_mode"] == "demo"
    assert body["status"] == "completed"
    assert body["project_name"] == "Mon projet"
    assert body["total_issues"] == len(body["findings"]) > 0
    assert any("Mode demo" in n for n in body["notices"])
    assert {f["source"] for f in body["findings"]} <= {"ruff", "bandit"}  # rien d'invente
    b608 = next(f for f in body["findings"] if f["rule_id"] == "B608")
    assert b608["recommendation"].startswith("[Demo]")
    assert b608["corrected_code"] is None  # pas de faux "code corrige" en mode demo
    assert "SELECT" in b608["original_code"]  # vrai code du fichier


def test_scores_clean_vs_vulnerable(client, auth_headers, vulnerable_code, clean_code):
    bad = _post_code(client, auth_headers, vulnerable_code).json()
    good = _post_code(client, auth_headers, clean_code).json()
    assert good["quality_score"] == 100 and good["security_score"] == 100
    assert good["total_issues"] == 0
    assert bad["quality_score"] < 70
    assert bad["severity_counts"]["High"] >= 1


def test_ai_disabled_by_user(client, auth_headers, clean_code):
    body = _post_code(client, auth_headers, clean_code, use_ai=False).json()
    assert body["ai_mode"] == "disabled"
    assert any("n'a pas ete envoye" in n for n in body["notices"])


def test_syntax_error_is_reported(client, auth_headers):
    body = _post_code(client, auth_headers, "def broken(:\n    pass\n").json()
    assert any(f["category"] == "syntax" for f in body["findings"])


# ------------------------------------------------------------------ mode IA (mock)
def test_live_ai_merges_explanations_and_grounds_findings(
    client, auth_headers, vulnerable_code, monkeypatch
):
    payload = {
        "summary": "Plusieurs risques de securite.",
        "static_explanations": [
            {"ref": 0, "why_problematic": "WHY0", "recommendation": "FAKE-REC",
             "corrected_code": "FIX0"}
        ],
        "ai_findings": [
            {"title": "Calcul dangereux", "category": "security", "severity": "critical",
             "line_number": 3, "original_code": "def calc(expression):",
             "description": "Peut etre abuse", "recommendation": "Valider l'entree",
             "corrected_code": "def calc(expression: str) -> float: ...", "confidence": "high"},
            {"title": "Ligne inventee", "category": "quality", "severity": "low",
             "line_number": 999, "original_code": "does_not_exist()", "description": "x"},
        ],
    }
    _fake_ai(monkeypatch, payload)
    body = _post_code(client, auth_headers, vulnerable_code).json()
    assert body["ai_mode"] == "live"
    assert body["summary"] == "Plusieurs risques de securite."

    ai_findings = [f for f in body["findings"] if f["source"] == "ai"]
    assert len(ai_findings) == 2
    good = next(f for f in ai_findings if f["title"] == "Calcul dangereux")
    assert good["severity"] == "Critical" and good["confidence"] == "High"
    assert good["line_number"] == 26  # corrige depuis le vrai code (l'IA avait dit 3)
    invented = next(f for f in ai_findings if f["title"] == "Ligne inventee")
    assert invented["line_number"] is None and invented["original_code"] is None

    explained = [f for f in body["findings"] if "FAKE-REC" in (f["recommendation"] or "")]
    assert len(explained) == 1 and explained[0]["corrected_code"] == "FIX0"
    assert "WHY0" in explained[0]["description"]
    assert any("POTENTIELLES" in n for n in body["notices"])
    assert body["security_score"] < 50  # un Critical pese lourd


def test_ai_failure_falls_back_to_static_results(client, auth_headers, vulnerable_code, monkeypatch):
    monkeypatch.setattr(settings, "groq_api_key", "test-key")

    def boom(messages):
        raise ai_service.AIUnavailableError("down")

    monkeypatch.setattr(ai_service, "call_groq", boom)
    body = _post_code(client, auth_headers, vulnerable_code).json()
    assert body["ai_mode"] == "failed" and body["status"] == "completed"
    assert body["total_issues"] > 0 and all(f["source"] != "ai" for f in body["findings"])
    assert any("n'a pas pu repondre" in n for n in body["notices"])


def test_ai_invalid_json_falls_back(client, auth_headers, clean_code, monkeypatch):
    monkeypatch.setattr(settings, "groq_api_key", "test-key")
    monkeypatch.setattr(ai_service, "call_groq", lambda m: "desole, pas de JSON")
    assert _post_code(client, auth_headers, clean_code).json()["ai_mode"] == "failed"


def test_ai_skipped_when_code_too_large_for_llm(client, auth_headers, clean_code, monkeypatch):
    monkeypatch.setattr(settings, "groq_api_key", "test-key")
    monkeypatch.setattr(settings, "ai_max_chars", 10)
    called = []
    monkeypatch.setattr(ai_service, "call_groq", lambda m: called.append(1) or "{}")
    body = _post_code(client, auth_headers, clean_code).json()
    assert body["ai_mode"] == "skipped_too_large" and not called


def test_ai_duplicate_of_static_finding_is_dropped(client, auth_headers, monkeypatch):
    code = "def f(x):\n    return eval(x)\n"
    payload = {"ai_findings": [
        {"title": "eval", "category": "security", "severity": "high", "line_number": 2,
         "original_code": "return eval(x)", "description": "doublon"}]}
    _fake_ai(monkeypatch, payload)
    body = _post_code(client, auth_headers, code).json()
    assert [f for f in body["findings"] if f["source"] == "ai"] == []


# ------------------------------------------------------------------ autres langages
def test_java_without_ai_key_is_refused_clearly(client, auth_headers):
    res = client.post("/api/analysis/code", json={"code": "class A {}", "language": "java"},
                      headers=auth_headers)
    assert res.status_code == 400 and "GROQ_API_KEY" in res.json()["detail"]


def test_java_with_ai_only_returns_ai_suggestions(client, auth_headers, monkeypatch):
    code = 'class A {\n  String q = "SELECT * FROM t WHERE id=" + id;\n}\n'
    payload = {"ai_findings": [
        {"title": "SQL injection potentielle", "category": "security", "severity": "high",
         "line_number": 2, "original_code": 'String q = "SELECT * FROM t WHERE id=" + id;',
         "description": "Concatenation SQL", "confidence": "medium"}]}
    _fake_ai(monkeypatch, payload)
    body = client.post("/api/analysis/code", json={"code": code, "language": "java"},
                       headers=auth_headers).json()
    assert body["ai_mode"] == "live" and len(body["findings"]) == 1
    assert body["findings"][0]["source"] == "ai" and body["findings"][0]["line_number"] == 2
    assert any("Aucun outil statique" in n for n in body["notices"])


def test_unsupported_language_rejected(client, auth_headers):
    res = client.post("/api/analysis/code", json={"code": "x", "language": "cobol"},
                      headers=auth_headers)
    assert res.status_code == 400


# ------------------------------------------------------------------ historique
def test_requires_auth(client):
    assert client.post("/api/analysis/code", json={"code": "x=1"}).status_code == 401
    assert client.get("/api/analysis").status_code == 401
    assert client.get("/api/analysis/1").status_code == 401
    assert client.delete("/api/analysis/1").status_code == 401


def test_list_get_delete_flow(client, auth_headers, vulnerable_code, clean_code):
    a = _post_code(client, auth_headers, vulnerable_code, project_name="A").json()
    b = _post_code(client, auth_headers, clean_code, project_name="B").json()

    lst = client.get("/api/analysis", headers=auth_headers).json()
    assert [x["project_name"] for x in lst] == ["B", "A"]  # plus recent d'abord
    assert "findings" not in lst[0] and "source_code" not in lst[0]
    assert lst[1]["severity_counts"]["High"] >= 1 and lst[0]["total_issues"] == 0

    page = client.get("/api/analysis?limit=1&offset=1", headers=auth_headers).json()
    assert len(page) == 1 and page[0]["id"] == a["id"]

    detail = client.get(f"/api/analysis/{a['id']}", headers=auth_headers).json()
    assert detail["source_code"] == vulnerable_code
    assert detail["total_issues"] == len(detail["findings"])
    lines = [f["line_number"] for f in detail["findings"] if f["line_number"]]
    assert lines == sorted(lines)

    assert client.delete(f"/api/analysis/{a['id']}", headers=auth_headers).status_code == 204
    assert client.get(f"/api/analysis/{a['id']}", headers=auth_headers).status_code == 404
    assert client.get(f"/api/analysis/{b['id']}", headers=auth_headers).status_code == 200


def test_users_cannot_see_or_delete_each_others_analyses(
    client, auth_headers, second_headers, clean_code
):
    mine = _post_code(client, auth_headers, clean_code).json()
    assert client.get(f"/api/analysis/{mine['id']}", headers=second_headers).status_code == 404
    assert client.delete(f"/api/analysis/{mine['id']}", headers=second_headers).status_code == 404
    assert client.get("/api/analysis", headers=second_headers).json() == []
    assert client.get(f"/api/analysis/{mine['id']}", headers=auth_headers).status_code == 200


def test_pagination_limits_validated(client, auth_headers):
    assert client.get("/api/analysis?limit=0", headers=auth_headers).status_code == 422
    assert client.get("/api/analysis?limit=1000", headers=auth_headers).status_code == 422


# ------------------------------------------------------------------ validation / securite
def test_code_endpoint_validation(client, auth_headers, monkeypatch):
    assert _post_code(client, auth_headers, "   \n").status_code == 422
    assert _post_code(client, auth_headers, "a\x00b").status_code == 415
    monkeypatch.setattr(settings, "max_code_size_bytes", 100)
    assert _post_code(client, auth_headers, "x = 1\n" * 100).status_code == 413


def test_project_name_is_sanitized(client, auth_headers, clean_code):
    body = _post_code(client, auth_headers, clean_code, project_name="  ok\x00name  ").json()
    assert body["project_name"] == "okname"


def test_rate_limit_returns_429_with_retry_after(client, auth_headers, clean_code, monkeypatch):
    monkeypatch.setattr(settings, "analysis_rate_limit", 2)
    assert _post_code(client, auth_headers, clean_code).status_code == 201
    assert _post_code(client, auth_headers, clean_code).status_code == 201
    third = _post_code(client, auth_headers, clean_code)
    assert third.status_code == 429 and int(third.headers["Retry-After"]) > 0


def test_rate_limit_is_per_user(client, auth_headers, second_headers, clean_code, monkeypatch):
    monkeypatch.setattr(settings, "analysis_rate_limit", 1)
    assert _post_code(client, auth_headers, clean_code).status_code == 201
    assert _post_code(client, auth_headers, clean_code).status_code == 429
    assert _post_code(client, second_headers, clean_code).status_code == 201


# ------------------------------------------------------------------ upload
def _upload(client, headers, name, content, **data):
    return client.post("/api/analysis/upload", headers=headers,
                       files={"file": (name, content, "application/octet-stream")}, data=data)


def test_upload_python_file(client, auth_headers, vulnerable_code):
    res = _upload(client, auth_headers, "app.py", vulnerable_code.encode())
    assert res.status_code == 201
    body = res.json()
    assert body["source_type"] == "upload" and body["language"] == "python"
    assert body["project_name"] == "app.py" and body["total_issues"] > 0


def test_upload_filename_path_traversal_is_neutralized(client, auth_headers, clean_code):
    res = _upload(client, auth_headers, "../../etc/passwd.py", clean_code.encode())
    assert res.status_code == 201
    assert res.json()["project_name"] == "passwd.py"


def test_upload_rejects_bad_extension(client, auth_headers):
    res = _upload(client, auth_headers, "virus.exe", b"MZ...")
    assert res.status_code == 415
    assert _upload(client, auth_headers, "noext", b"x = 1").status_code == 415


def test_upload_rejects_binary_and_non_utf8(client, auth_headers):
    assert _upload(client, auth_headers, "x.py", b"\x00\x01\x02").status_code == 415
    assert _upload(client, auth_headers, "x.py", "é".encode("latin-1") * 5).status_code == 415


def test_upload_rejects_too_large(client, auth_headers, monkeypatch):
    monkeypatch.setattr(settings, "max_code_size_bytes", 500)
    assert _upload(client, auth_headers, "big.py", b"x = 1\n" * 200).status_code == 413


def test_upload_requires_auth(client):
    res = client.post("/api/analysis/upload", files={"file": ("a.py", b"x=1")})
    assert res.status_code == 401


def test_health_reports_ai_mode(client, monkeypatch):
    assert client.get("/api/health").json()["ai_mode"] == "demo"
    monkeypatch.setattr(settings, "groq_api_key", "k")
    assert client.get("/api/health").json()["ai_mode"] == "live"
