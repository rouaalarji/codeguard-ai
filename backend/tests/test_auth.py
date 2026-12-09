USER = {"username": "chadha", "email": "chadha@example.com", "password": "StrongPass123"}


def test_register_ok_and_password_not_returned(client):
    res = client.post("/api/auth/register", json=USER)
    assert res.status_code == 201
    body = res.json()
    assert body["email"] == "chadha@example.com"
    assert "password" not in body and "hashed_password" not in body


def test_register_duplicate_email(client):
    client.post("/api/auth/register", json=USER)
    res = client.post("/api/auth/register", json={**USER, "username": "autre"})
    assert res.status_code == 409


def test_register_short_password_rejected(client):
    res = client.post("/api/auth/register", json={**USER, "password": "123"})
    assert res.status_code == 422


def test_register_invalid_email_rejected(client):
    res = client.post("/api/auth/register", json={**USER, "email": "pas-un-email"})
    assert res.status_code == 422


def test_login_ok_and_me(client):
    client.post("/api/auth/register", json=USER)
    res = client.post("/api/auth/login", data={"username": USER["email"], "password": USER["password"]})
    assert res.status_code == 200
    token = res.json()["access_token"]
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["username"] == "chadha"


def test_login_with_username(client):
    client.post("/api/auth/register", json=USER)
    res = client.post("/api/auth/login", data={"username": "chadha", "password": USER["password"]})
    assert res.status_code == 200


def test_login_wrong_password(client):
    client.post("/api/auth/register", json=USER)
    res = client.post("/api/auth/login", data={"username": USER["email"], "password": "MauvaisMdp1"})
    assert res.status_code == 401


def test_me_without_token(client):
    assert client.get("/api/auth/me").status_code == 401


def test_me_with_fake_token(client):
    res = client.get("/api/auth/me", headers={"Authorization": "Bearer faux.token.ici"})
    assert res.status_code == 401


def test_validation_errors_never_echo_secrets(client):
    res = client.post("/api/auth/register", json={**USER, "password": "SecretPw"[:7]})
    assert res.status_code == 422
    assert "SecretP" not in res.text and '"input"' not in res.text
    assert res.json()["detail"][0]["loc"][-1] == "password"  # le champ fautif reste indique
