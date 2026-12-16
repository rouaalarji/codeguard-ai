"""Donnees d'exemple pour explorer l'application: `python -m app.scripts.seed_demo`.

Ce script cree un compte de DEMONSTRATION et quelques analyses. Ce ne sont pas de fausses donnees:
chaque analyse est calculee pour de vrai par les outils statiques (Ruff et Bandit) sur des extraits de
code fournis ci-dessous. Deux choses sont volontairement "demo":
- les recommandations sont les recommandations PREDEFINIES du mode demo (marquees [Demo]), meme si une
  cle IA est configuree: aucun code n'est envoye a un service externe;
- les dates sont repartie sur les derniers jours pour que le graphique d'activite soit lisible.
A ne pas utiliser en production (mot de passe connu).
"""
import argparse
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import hash_password
from app.database.connection import Base, SessionLocal, engine
from app.database.schema import ensure_schema
from app.models.analysis import Analysis
from app.models.user import User
from app.services import analysis_service

DEMO_USERNAME = "demo"
DEMO_EMAIL = "demo@example.com"
DEMO_PASSWORD = "Demo-Pass-2026"
PROJECT_PREFIX = "Démo · "

PAYMENT_API = '''import hashlib
import os
import pickle
import subprocess

PASSWORD = "SuperSecret123"


def get_user(cursor, name):
    query = "SELECT * FROM users WHERE name = '" + name + "'"
    cursor.execute(query)


def run(cmd):
    subprocess.call(cmd, shell=True)


def load(data):
    return pickle.loads(data)


def hash_password(p):
    return hashlib.md5(p.encode()).hexdigest()


def calc(expression):
    unused = 42
    return eval(expression)
'''

IMPORT_SCRIPT = '''import random
import requests


def fetch(url, retries=[]):
    response = requests.get(url, verify=False)
    return response.json()


def make_token():
    return str(random.random())


def import_rows(rows):
    for row in rows:
        try:
            assert row["id"]
            save(row)
        except:
            pass
'''

AUTH_SERVICE = '''import hashlib
import os
import tempfile

from flask import Flask

app = Flask(__name__)
SECRET_KEY = "change-me-please"


def hash_token(token):
    return hashlib.sha1(token.encode()).hexdigest()


def export(path):
    os.system("tar czf " + path)
    return tempfile.mktemp()


if __name__ == "__main__":
    app.run(debug=True)
'''

UTILITIES = '''"""Fonctions utilitaires propres."""
import hashlib
import secrets


def make_token() -> str:
    return secrets.token_urlsafe(32)


def checksum(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()
'''

REPORT_TOOL = '''import json
import os


def load_config(path):
    unused_value = 3
    with open(path) as handle:
        return json.load(handle)


def total(values):
    result = 0
    for value in values:
        result += value
    return result
'''

# (nom du projet, code, nombre de jours dans le passe)
SAMPLES = [
    ("API de paiement", PAYMENT_API, 9),
    ("Script d'import", IMPORT_SCRIPT, 7),
    ("Utilitaires", UTILITIES, 6),
    ("Service d'authentification", AUTH_SERVICE, 4),
    ("Outil de rapport", REPORT_TOOL, 2),
    ("API de paiement (v2)", PAYMENT_API, 1),
    ("Utilitaires (v2)", UTILITIES, 0),
]


def _demo_user(db: Session) -> User:
    user = db.scalar(select(User).where(User.email == DEMO_EMAIL))
    if user is None:
        user = User(username=DEMO_USERNAME, email=DEMO_EMAIL, hashed_password=hash_password(DEMO_PASSWORD))
        db.add(user)
        db.commit()
        db.refresh(user)
    return user


def seed(db: Session, reset: bool = False) -> tuple[User, int]:
    """Cree le compte de demo et ses analyses. Retourne (utilisateur, nombre d'analyses creees)."""
    user = _demo_user(db)
    existing = db.scalars(select(Analysis).where(Analysis.user_id == user.id)).all()
    if existing and not reset:
        return user, 0
    for analysis in existing:
        db.delete(analysis)
    db.commit()

    previous_key = settings.groq_api_key
    settings.groq_api_key = ""  # mode demo: aucune donnee n'est envoyee a un service externe
    try:
        now = datetime.now(timezone.utc)
        for name, code, days_ago in SAMPLES:
            outcome = analysis_service.compute_analysis(code, "python", use_ai=True)
            analysis = analysis_service.store_analysis(
                db, user, outcome, code=code, language="python", project_name=PROJECT_PREFIX + name, source_type="paste"
            )
            analysis.created_at = now - timedelta(days=days_ago, hours=days_ago % 5)
        db.commit()
    finally:
        settings.groq_api_key = previous_key
    return user, len(SAMPLES)


def main() -> None:
    parser = argparse.ArgumentParser(description="Cree un compte de demonstration avec des analyses d'exemple.")
    parser.add_argument("--reset", action="store_true", help="recree les analyses de demonstration")
    args = parser.parse_args()

    Base.metadata.create_all(bind=engine)
    ensure_schema(engine)
    with SessionLocal() as db:
        user, created = seed(db, reset=args.reset)
        email = user.email  # a lire AVANT la fermeture de la session (sinon l'objet est detache)

    print()
    print("Compte de démonstration prêt.")
    print(f"  Email        : {email}")
    print(f"  Mot de passe : {DEMO_PASSWORD}")
    print(f"  Analyses     : {created} créées" if created else "  Analyses     : déjà présentes (utilise --reset pour les recréer)")
    print("Ce compte est réservé aux tests : ne l'utilise pas en production.")
    print()


if __name__ == "__main__":
    main()
