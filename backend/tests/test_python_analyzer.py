from app.analyzers.python_analyzer import analyze_python


def _ids(findings):
    return {f.rule_id for f in findings}


def test_detects_security_issues_with_bandit(vulnerable_code):
    findings, errors = analyze_python(vulnerable_code)
    assert errors == []
    bandit = [f for f in findings if f.source == "bandit"]
    ids = _ids(bandit)
    assert "B105" in ids  # mot de passe en dur
    assert "B608" in ids  # SQL injection (requete construite par concatenation)
    assert "B602" in ids  # subprocess avec shell=True
    assert "B301" in ids  # pickle
    assert "B307" in ids  # eval
    assert all(f.category == "security" for f in bandit)


def test_detects_quality_issues_with_ruff(vulnerable_code):
    findings, _ = analyze_python(vulnerable_code)
    ruff_ids = _ids([f for f in findings if f.source == "ruff"])
    assert "F841" in ruff_ids  # variable inutilisee
    assert "F401" in ruff_ids  # import "os" non utilise


def test_line_numbers_come_from_tools(vulnerable_code):
    findings, _ = analyze_python(vulnerable_code)
    lines = vulnerable_code.splitlines()
    eval_finding = next(f for f in findings if f.rule_id == "B307")
    assert "eval" in lines[eval_finding.line_number - 1]


def test_clean_code_has_no_findings(clean_code):
    findings, errors = analyze_python(clean_code)
    assert errors == []
    assert findings == []


def test_syntax_error_is_reported():
    findings, _ = analyze_python("def broken(:\n    pass\n")
    assert any(f.category == "syntax" and f.severity == "High" for f in findings)


def test_code_is_never_executed(tmp_path):
    marker = tmp_path / "executed.txt"
    code = f"open(r'{marker}', 'w').write('oops')\n"
    analyze_python(code)
    assert not marker.exists()


def test_endpoint_requires_auth(client):
    res = client.post("/api/analysis/static", json={"code": "print(1)", "language": "python"})
    assert res.status_code == 401


def test_endpoint_returns_findings(client, auth_headers, vulnerable_code):
    res = client.post(
        "/api/analysis/static",
        json={"code": vulnerable_code, "language": "python"},
        headers=auth_headers,
    )
    assert res.status_code == 200
    body = res.json()
    assert body["total_issues"] == len(body["findings"]) > 0


def test_endpoint_unsupported_language(client, auth_headers):
    res = client.post(
        "/api/analysis/static", json={"code": "int x;", "language": "java"}, headers=auth_headers
    )
    assert res.status_code == 400


def test_endpoint_rejects_empty_code(client, auth_headers):
    res = client.post(
        "/api/analysis/static", json={"code": "", "language": "python"}, headers=auth_headers
    )
    assert res.status_code == 422


def test_endpoint_rejects_too_large_code(client, auth_headers):
    big = "x = 1\n" * 100_000
    res = client.post(
        "/api/analysis/static", json={"code": big, "language": "python"}, headers=auth_headers
    )
    assert res.status_code == 413
