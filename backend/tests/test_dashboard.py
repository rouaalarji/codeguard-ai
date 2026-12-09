from datetime import datetime, timezone


def _analyze(client, headers, code, language="python", **extra):
    res = client.post("/api/analysis/code", json={"code": code, "language": language, **extra}, headers=headers)
    assert res.status_code == 201, res.text
    return res.json()


def test_requires_auth(client):
    assert client.get("/api/dashboard/stats").status_code == 401


def test_empty_dashboard(client, auth_headers):
    body = client.get("/api/dashboard/stats", headers=auth_headers).json()
    assert body["total_analyses"] == 0 and body["total_issues"] == 0
    assert body["critical_issues"] == 0
    assert body["avg_quality_score"] is None and body["avg_security_score"] is None
    assert body["languages"] == []
    assert body["severity_distribution"] == {"Critical": 0, "High": 0, "Medium": 0, "Low": 0}
    assert len(body["activity"]) == 14 and all(p["count"] == 0 for p in body["activity"])


def test_stats_match_saved_analyses(client, auth_headers, vulnerable_code, clean_code):
    bad = _analyze(client, auth_headers, vulnerable_code)
    good = _analyze(client, auth_headers, clean_code)
    _analyze(client, auth_headers, clean_code)
    body = client.get("/api/dashboard/stats", headers=auth_headers).json()

    assert body["total_analyses"] == 3
    assert body["total_issues"] == bad["total_issues"] + good["total_issues"] * 2
    assert body["severity_distribution"] == bad["severity_counts"]
    assert body["languages"] == [{"language": "python", "count": 3}]
    expected_avg = round((bad["quality_score"] + 100 + 100) / 3, 1)
    assert body["avg_quality_score"] == expected_avg
    assert body["avg_security_score"] is not None
    assert body["critical_issues"] == bad["severity_counts"]["Critical"]


def test_activity_counts_today(client, auth_headers, clean_code):
    _analyze(client, auth_headers, clean_code)
    _analyze(client, auth_headers, clean_code)
    body = client.get("/api/dashboard/stats?days=7", headers=auth_headers).json()
    assert len(body["activity"]) == 7
    today = datetime.now(timezone.utc).date().isoformat()
    assert body["activity"][-1] == {"date": today, "count": 2}
    assert sum(p["count"] for p in body["activity"][:-1]) == 0
    dates = [p["date"] for p in body["activity"]]
    assert dates == sorted(dates)


def test_most_analyzed_languages_sorted(client, auth_headers, monkeypatch):
    from app.core.config import settings
    from app.services import ai_service
    import json

    monkeypatch.setattr(settings, "groq_api_key", "k")
    monkeypatch.setattr(ai_service, "call_groq", lambda m: json.dumps({}))
    _analyze(client, auth_headers, "class A {}", language="java")
    _analyze(client, auth_headers, "class B {}", language="java")
    _analyze(client, auth_headers, "const a = 1;", language="javascript")
    _analyze(client, auth_headers, "x = 1\n", language="python", use_ai=False)
    langs = client.get("/api/dashboard/stats", headers=auth_headers).json()["languages"]
    assert langs[0] == {"language": "java", "count": 2}
    assert {l["language"] for l in langs} == {"java", "javascript", "python"}


def test_stats_are_per_user(client, auth_headers, second_headers, vulnerable_code):
    _analyze(client, auth_headers, vulnerable_code)
    mine = client.get("/api/dashboard/stats", headers=auth_headers).json()
    other = client.get("/api/dashboard/stats", headers=second_headers).json()
    assert mine["total_analyses"] == 1 and other["total_analyses"] == 0
    assert other["total_issues"] == 0 and other["languages"] == []


def test_days_parameter_validated(client, auth_headers):
    assert client.get("/api/dashboard/stats?days=3", headers=auth_headers).status_code == 422
    assert client.get("/api/dashboard/stats?days=500", headers=auth_headers).status_code == 422
    assert len(client.get("/api/dashboard/stats?days=30", headers=auth_headers).json()["activity"]) == 30


def test_deleted_analysis_leaves_stats(client, auth_headers, vulnerable_code):
    a = _analyze(client, auth_headers, vulnerable_code)
    client.delete(f"/api/analysis/{a['id']}", headers=auth_headers)
    body = client.get("/api/dashboard/stats", headers=auth_headers).json()
    assert body["total_analyses"] == 0
    assert body["severity_distribution"]["High"] == 0
