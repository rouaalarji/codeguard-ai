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
- [x] Jour 8: frontend Vite + React + TypeScript + Tailwind, theme sombre, sidebar
- [x] Jour 9: pages Login / Register, routes protegees, Axios + JWT
- [x] Jour 10: page Nouvelle analyse (Monaco, upload, choix du langage, option IA)
- [x] Jour 11: page Resultats (scores, lignes surlignees, cartes de problemes, filtres)
- [x] Jour 12: comparaison original / corrige (diff cote a cote) + bouton Copier
- [x] Jour 13: page Historique (recherche, filtre par langage, suppression avec confirmation, pagination)
- [x] Jour 14: Dashboard (cartes, graphiques Recharts, langages) + `GET /api/dashboard/stats`
- [x] Jour 15: connexion GitHub par token (verifie, chiffre, jamais renvoye au frontend)
- [x] Jour 16: depots, fichiers analysables, analyse d'un fichier (consentement pour les depots prives)
- [x] Jour 17: liste des Pull Requests + fichiers modifies et diff
- [x] Jour 18: revue d'une Pull Request (fichiers modifies analyses, lignes ajoutees par la PR reperees)
- [x] Jour 19: pages Depots GitHub, fichiers d'un depot, Pull Requests, revue d'une PR
- [x] Jour 20: rapports Markdown et PDF (analyses et revues de Pull Request)
- [x] Jour 21: page Parametres (profil, theme clair/sombre, couleur d'accent, GitHub, preferences) + corrections
- [x] Jour 22: Docker complet (PostgreSQL + backend + interface servie par nginx), `docker compose up --build`
- [x] Jour 23: test "machine propre" (script de test de bout en bout, mise a niveau d'une ancienne base, donnees d'exemple)
- [ ] Jours 24-28: isolation des analyseurs, tests, finition, README final et demonstration

## Lancer avec Docker (toute l'application)
```bash
cp .env.example .env      # facultatif pour essayer; change SECRET_KEY et POSTGRES_PASSWORD pour de vrai
docker compose up --build
```
La premiere construction prend quelques minutes. Ensuite:

| Adresse | Contenu |
|---|---|
| http://localhost:8080 | L'application (interface servie par nginx, API proxifiee sur `/api`) |
| http://localhost:8000/docs | Documentation de l'API (Swagger), accessible seulement depuis cet ordinateur |

Pour explorer l'application avec des donnees (compte de demonstration + 7 analyses reelles):
```bash
docker compose exec backend python -m app.scripts.seed_demo
# Email: demo@example.com   Mot de passe: Demo-Pass-2026   (ne jamais utiliser en production)
```

Verifier que tout fonctionne (13 verifications, Python seulement, aucun code envoye a une IA):
```bash
python scripts/smoke_test.py
```

Architecture Docker:
- `db`: PostgreSQL 16, **aucun port publie** (seul le backend peut le joindre), donnees dans le volume `pgdata`.
- `backend`: FastAPI, utilisateur sans droits, `no-new-privileges`, toutes les capacites Linux retirees,
  surveille par un healthcheck qui verifie aussi la base.
- `frontend`: construction Node 22, puis nginx (en-tetes de securite, cache long des fichiers generes,
  repli vers `index.html` pour React Router, delai de 330 s pour les revues de Pull Request).
- La base d'une ancienne version est mise a niveau automatiquement au demarrage (colonnes ajoutees, rien n'est perdu).

Commandes utiles: `docker compose logs -f backend` (journaux), `docker compose down` (arreter),
`docker compose down -v` (arreter ET effacer la base).

## Lancer sans Docker (developpement)
```bash
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
# Base de donnees rapide pour tester (SQLite):
export DATABASE_URL=sqlite:///./dev.db               # Windows PowerShell: $env:DATABASE_URL="sqlite:///./dev.db"
uvicorn app.main:app --reload
```

## Frontend (developpement)
Prerequis: Node.js 20 ou plus recent. Le backend doit tourner sur http://localhost:8000.
```bash
cd frontend
npm install
npm run dev          # http://localhost:5173 (les appels /api sont envoyes au backend par un proxy)
```
Autres commandes: `npm test` (124 tests), `npm run build`, `npm run typecheck`.

## Tests
```bash
cd backend && pip install -r requirements-dev.txt && pytest -q   # 183 tests
cd frontend && npm test      # 124 tests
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
| POST | /api/github/connect | Connecte GitHub avec un token (verifie puis chiffre) |
| GET / DELETE | /api/github/status, /api/github/connection | Etat de la connexion / deconnexion |
| GET | /api/github/repositories | Depots accessibles (pagination) |
| GET | /api/github/repositories/{owner}/{repo}/files | Fichiers de code analysables |
| POST | /api/github/repositories/{owner}/{repo}/analyze | Analyse un fichier d'un depot |
| GET | /api/github/pull-requests/{owner}/{repo} | Pull Requests (`state`, pagination) |
| GET | /api/github/pull-requests/{owner}/{repo}/{number}/files | Fichiers modifies (+ `include_patch`) |
| POST | /api/github/pull-requests/{owner}/{repo}/{number}/review | Revue d'une PR (fichiers modifies + lignes ajoutees) |
| GET / DELETE | /api/github/reviews, /api/github/reviews/{id} | Historique des revues de PR |
| GET | /api/reports/{analysis_id}/markdown, /pdf | Rapport d'une analyse |
| GET | /api/reports/pull-requests/{review_id}/markdown, /pdf | Rapport d'une revue de PR |
| GET | /api/dashboard/stats | Statistiques du tableau de bord (`days` de 7 a 90) |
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

## Integration GitHub (lecture seule)
Cree un **token fine-grained** (GitHub > Settings > Developer settings > Personal access tokens >
Fine-grained tokens) avec: acces aux depots voulus, **Contents: Read-only**, **Pull requests: Read-only**
(Metadata est ajoute automatiquement). Pas de droit d'ecriture.

Securite:
- Le token est verifie aupres de GitHub, puis **chiffre (Fernet)** avant stockage. Il n'est jamais renvoye
  par l'API, jamais journalise, et n'apparait dans aucun message d'erreur.
- Cle de chiffrement: `GITHUB_TOKEN_ENCRYPTION_KEY` (sinon derivee de `SECRET_KEY`).
- L'URL de GitHub est fixe; owner, repo, ref et chemins sont valides avant d'etre utilises.
- Un token GitHub refuse n'est jamais renvoye en 401 (le frontend croirait la session expiree): 409.
- **Depot prive + IA externe = consentement explicite** (`consent_external_ai`), sinon 409 `consent_required`.
- Un token classique avec le droit d'ecriture (`repo`...) declenche un avertissement.
- Limitation de debit: 60 appels GitHub/minute et 5 essais de connexion/10 min par utilisateur.

## Revue d'une Pull Request
`POST /api/github/pull-requests/{owner}/{repo}/{number}/review` analyse les fichiers de code modifies par la PR
(au commit `head`), puis marque chaque remarque `in_diff` si elle porte sur une ligne AJOUTEE par la PR.
L'utilisateur voit d'abord ce que sa modification introduit, pas les defauts deja presents.
- Les fichiers sont analyses en parallele; chaque fichier analyse coute une analyse du quota.
- Un fichier en erreur n'empeche pas la revue des autres (il est signale avec sa raison).
- Depot prive + IA externe: consentement obligatoire (`consent_external_ai`), verifie AVANT tout telechargement.
- La revue est enregistree (table `pull_request_reviews`) pour pouvoir etre rouverte et exportee.

## Rapports
Markdown et PDF sont generes a partir de la meme description du rapport (memes informations):
informations du projet, date, langage, scores, problemes de securite, autres problemes, recommandations
et code corrige. Les suggestions de l'IA y sont clairement distinguees des resultats des outils statiques.

## Interface
- Theme **clair** (par defaut), **sombre** ou **systeme**, et 6 couleurs d'accent (Parametres > Apparence).
- Monaco est **embarque** dans l'application (pas de CDN): l'editeur marche hors ligne.
- Preferences enregistrees dans le navigateur (theme, accent, utilisation de l'IA par defaut).
