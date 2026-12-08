# CodeGuard AI

Plateforme de revue de code avec IA + analyse statique (Ruff, Bandit).

## Etat d'avancement
- [x] Jour 1: structure, base de donnees (4 tables), Docker Compose (PostgreSQL + backend)
- [x] Jour 2: authentification JWT (register, login, me)
- [x] Jour 3: analyse statique Python (Ruff + Bandit) + tests
- [x] Jour 4: service IA (Groq, JSON valide par Pydantic, verification des numeros de ligne) + mode demo
- [x] Jour 5: analyse complete sauvegardee, scores, historique (list / detail / delete), upload
- [x] Jour 6: securite (validation des fichiers, anti path traversal, limitation de debit)
- [x] Jour 7: 73 tests Pytest (outils statiques, IA simulee, API, validation)
- [ ] Semaine 2: frontend React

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

## Endpoints (Jours 1-7)
| Methode | Route | Role |
|---|---|---|
| POST | /api/auth/register, /api/auth/login | Compte et JWT |
| GET | /api/auth/me | Profil |
| POST | /api/analysis/code | Analyse complete d'un code colle (statique + IA ou demo) |
| POST | /api/analysis/upload | Idem avec un fichier (.py .js .jsx .ts .tsx .java) |
| POST | /api/analysis/static | Analyse statique seule, sans sauvegarde |
| GET | /api/analysis | Historique (limit, offset) |
| GET / DELETE | /api/analysis/{id} | Detail / suppression |
| GET | /api/health | Etat + `ai_mode` (live ou demo) |

## Mode IA et mode demo
- Avec `GROQ_API_KEY` dans `.env`: les resultats des outils statiques sont expliques par le LLM,
  qui peut aussi ajouter des problemes POTENTIELS (source `ai`).
- Sans cle: **mode demo**. Les problemes viennent toujours des vrais outils (Ruff, Bandit);
  les recommandations sont predefinies et marquees `[Demo]`. Rien n'est presente comme de l'IA.
- Python: outils statiques + IA. Java / JavaScript / TypeScript: IA seulement (cle obligatoire).
- `use_ai: false` pour que le code ne quitte jamais le serveur.

## Securite (resume)
- Le code analyse n'est jamais execute; `subprocess` sans `shell=True`, avec timeout.
- Upload: extensions autorisees, taille limitee, texte UTF-8 uniquement, nom de fichier nettoye
  (jamais utilise comme chemin disque).
- Le LLM ne decide pas des numeros de ligne: chaque ligne annoncee est verifiee dans le vrai code.
- Le code est traite comme une donnee non fiable dans le prompt (prompt injection) et la reponse
  du LLM est validee par un schema.
- Limitation de debit par utilisateur (en memoire; Redis en production multi-workers).
- Une analyse n'est visible que par son proprietaire (404 sinon).

## Changer le schema de base de donnees
Le projet cree les tables automatiquement (pas d'Alembic pour l'instant). Apres une
modification des modeles, repars d'une base vide: `docker compose down -v`.
