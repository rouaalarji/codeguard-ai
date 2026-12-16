"""Test de bout en bout d'une installation de CodeGuard AI (Docker ou autre).

Utilisation (aucune installation: Python seulement):
    python scripts/smoke_test.py                       # interface sur http://localhost:8080
    python scripts/smoke_test.py --base-url http://localhost:5173

Le script cree un compte de test ("smoke-...") et une analyse qu'il supprime a la fin. Il n'envoie aucun
code a un service d'IA (use_ai=false). Code de sortie: 0 si tout est OK, 1 sinon.
"""
import argparse
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid

VULNERABLE = (
    "import subprocess\n\n\ndef run(cmd):\n    subprocess.call(cmd, shell=True)\n\n\n"
    "def calc(x):\n    return eval(x)\n"
)


class Client:
    def __init__(self, base_url: str):
        self.base = base_url.rstrip("/")
        self.token: str | None = None

    def request(self, method: str, path: str, *, json_body=None, form=None, raw=None, headers=None):
        data, hdrs = None, dict(headers or {})
        if json_body is not None:
            data = json.dumps(json_body).encode()
            hdrs["Content-Type"] = "application/json"
        elif form is not None:
            data = urllib.parse.urlencode(form).encode()
            hdrs["Content-Type"] = "application/x-www-form-urlencoded"
        elif raw is not None:
            data = raw
        if self.token:
            hdrs["Authorization"] = f"Bearer {self.token}"
        req = urllib.request.Request(self.base + path, data=data, headers=hdrs, method=method)
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                return resp.status, dict(resp.headers), resp.read()
        except urllib.error.HTTPError as exc:
            return exc.code, dict(exc.headers), exc.read()

    def json(self, method: str, path: str, **kw):
        status, headers, body = self.request(method, path, **kw)
        try:
            return status, json.loads(body or b"null")
        except ValueError:
            return status, None


def multipart(filename: str, content: bytes) -> tuple[bytes, dict]:
    boundary = uuid.uuid4().hex
    body = (
        f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{filename}\"\r\n"
        f"Content-Type: application/octet-stream\r\n\r\n"
    ).encode() + content + f"\r\n--{boundary}--\r\n".encode()
    return body, {"Content-Type": f"multipart/form-data; boundary={boundary}"}


def main() -> int:
    parser = argparse.ArgumentParser(description="Test de bout en bout de CodeGuard AI")
    parser.add_argument("--base-url", default="http://localhost:8080", help="adresse de l'interface (defaut: %(default)s)")
    args = parser.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")

    c = Client(args.base_url)
    results: list[tuple[bool, str, str]] = []

    def check(name: str, fn):
        try:
            detail = fn() or ""
            results.append((True, name, str(detail)))
        except AssertionError as exc:
            results.append((False, name, f"{exc}"))
        except Exception as exc:  # noqa: BLE001 - on veut continuer et tout rapporter
            results.append((False, name, f"{type(exc).__name__}: {exc}"))

    state: dict = {}
    email = f"smoke-{int(time.time())}-{uuid.uuid4().hex[:6]}@example.com"
    username = "smoke" + uuid.uuid4().hex[:8]
    password = "Smoke-Pass-" + uuid.uuid4().hex[:8]

    def interface():
        status, headers, body = c.request("GET", "/")
        assert status == 200, f"HTTP {status}"
        assert b'id="root"' in body, "la page ne ressemble pas a l'interface React"

    def spa_fallback():
        status, _, body = c.request("GET", "/analysis/new")
        assert status == 200 and b'id="root"' in body, f"HTTP {status} (les adresses internes doivent renvoyer l'interface)"

    def security_headers():
        _, headers, _ = c.request("GET", "/")
        low = {k.lower(): v for k, v in headers.items()}
        assert low.get("x-content-type-options") == "nosniff", "en-tete X-Content-Type-Options absent"
        assert low.get("x-frame-options") == "DENY", "en-tete X-Frame-Options absent"

    def health():
        status, body = c.json("GET", "/api/health")
        assert status == 200, f"HTTP {status}: {body}"
        assert body["status"] == "ok" and body["database"] == "ok", body
        state["ai_mode"] = body["ai_mode"]
        return f"base de donnees OK, IA: {'cle configuree' if body['ai_mode'] == 'live' else 'mode demo'}"

    def auth_required():
        status, _ = c.json("GET", "/api/analysis")
        assert status == 401, f"HTTP {status} (devrait etre 401 sans connexion)"

    def register_login():
        status, body = c.json("POST", "/api/auth/register", json_body={"username": username, "email": email, "password": password})
        assert status == 201, f"inscription: HTTP {status} {body}"
        status, body = c.json("POST", "/api/auth/login", form={"username": email, "password": password})
        assert status == 200 and body.get("access_token"), f"connexion: HTTP {status}"
        c.token = body["access_token"]
        status, me = c.json("GET", "/api/auth/me")
        assert status == 200 and me["email"] == email, f"/me: HTTP {status}"
        assert "password" not in json.dumps(me).lower(), "le mot de passe ne doit jamais etre renvoye"

    def analyze():
        status, body = c.json("POST", "/api/analysis/code", json_body={"code": VULNERABLE, "language": "python", "project_name": "Test de bout en bout", "use_ai": False})
        assert status == 201, f"HTTP {status}: {body}"
        rules = {f["rule_id"] for f in body["findings"]}
        assert {"B602", "B307"} <= rules, f"Bandit n'a pas detecte shell=True / eval (regles vues: {sorted(rules)})"
        assert body["quality_score"] is not None and body["quality_score"] < 100, body["quality_score"]
        state["analysis_id"] = body["id"]
        return f"{body['total_issues']} problemes, score {body['quality_score']:.0f}/100"

    def history_and_detail():
        status, lst = c.json("GET", "/api/analysis")
        assert status == 200 and any(a["id"] == state["analysis_id"] for a in lst), "analyse absente de l'historique"
        status, detail = c.json("GET", f"/api/analysis/{state['analysis_id']}")
        assert status == 200 and detail["source_code"] == VULNERABLE, "le code enregistre ne correspond pas"

    def dashboard():
        status, stats = c.json("GET", "/api/dashboard/stats")
        assert status == 200 and stats["total_analyses"] >= 1 and stats["total_issues"] >= 1, stats

    def reports():
        aid = state["analysis_id"]
        status, headers, body = c.request("GET", f"/api/reports/{aid}/markdown")
        assert status == 200 and body.startswith(b"# Rapport de revue de code"), f"Markdown: HTTP {status}"
        status, headers, body = c.request("GET", f"/api/reports/{aid}/pdf")
        assert status == 200 and body.startswith(b"%PDF-") and len(body) > 2000, f"PDF: HTTP {status}"
        return f"PDF de {len(body) // 1024} Ko"

    def upload_rules():
        body, hdrs = multipart("virus.exe", b"MZ\x90\x00")
        status, _, _ = c.request("POST", "/api/analysis/upload", raw=body, headers=hdrs)
        assert status == 415, f"un .exe doit etre refuse (HTTP 415), recu {status}"
        body, hdrs = multipart("app.py", b"x = 1\n")
        status, _, raw = c.request("POST", "/api/analysis/upload", raw=body, headers=hdrs)
        assert status == 201, f"un fichier .py valide doit etre accepte, recu HTTP {status}"
        state["upload_id"] = json.loads(raw)["id"]

    def github_status():
        status, body = c.json("GET", "/api/github/status")
        assert status == 200 and body["connected"] is False, body

    def cleanup():
        for key in ("analysis_id", "upload_id"):
            if key in state:
                status, _, _ = c.request("DELETE", f"/api/analysis/{state[key]}")
                assert status == 204, f"suppression: HTTP {status}"
        status, _ = c.json("GET", f"/api/analysis/{state['analysis_id']}")
        assert status == 404, "l'analyse supprimee doit etre introuvable"

    steps = [
        ("Interface accessible", interface),
        ("Adresses internes de l'interface (React Router)", spa_fallback),
        ("En-tetes de securite", security_headers),
        ("Serveur et base de donnees (/api/health)", health),
        ("API protegee sans connexion (401)", auth_required),
        ("Inscription, connexion et profil", register_login),
        ("Analyse d'un code vulnerable (Ruff + Bandit)", analyze),
        ("Historique et detail", history_and_detail),
        ("Tableau de bord", dashboard),
        ("Rapports Markdown et PDF", reports),
        ("Import de fichiers (.exe refuse, .py accepte)", upload_rules),
        ("GitHub (non connecte par defaut)", github_status),
        ("Suppression", cleanup),
    ]
    print(f"\nTest de CodeGuard AI sur {args.base_url}\n")
    for name, fn in steps:
        check(name, fn)
        ok, _, detail = results[-1]
        print(f"  [{'OK' if ok else 'ECHEC'}] {name}" + (f"  -  {detail}" if detail else ""))
        if not ok and name.startswith(("Interface", "Serveur")):
            print("\n  Arret: sans interface ou sans serveur, les autres tests n'ont pas de sens.")
            break

    failed = [r for r in results if not r[0]]
    print(f"\n{len(results) - len(failed)}/{len(results)} verifications reussies.")
    if failed:
        print("Echecs:")
        for _, name, detail in failed:
            print(f"  - {name}: {detail}")
        return 1
    print("Tout fonctionne.\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
