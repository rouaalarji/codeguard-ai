# CodeGuard AI

Plateforme de revue de code avec IA + analyse statique (Ruff, Bandit).

## Etat d'avancement
- [x] Jour 1: structure, base de donnees (4 tables), Docker Compose (PostgreSQL + backend)
- [x] Jour 2: authentification JWT (register, login, me)
- [x] Jour 3: analyse statique Python (Ruff + Bandit) + tests
- [ ] Jour 4: IA (Groq) + mode demo
- [ ] Jour 5: sauvegarde des analyses + score de qualite

## Lancer (avec Docker)
```bash
cp .env.example .env      # puis change SECRET_KEY et POSTGRES_PASSWORD
docker compose up --build
# API: http://localhost:8000   Swagger: http://localhost:8000/docs
```

## Lancer sans Docker (developpement)
```bash
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
# Base de donnees rapide pour tester (SQLite):
export DATABASE_URL=sqlite:///./dev.db               # Windows PowerShell: $env:DATABASE_URL="sqlite:///./dev.db"
uvicorn app.main:app --reload
```

## Tests
```bash
cd backend && pytest -q
```
