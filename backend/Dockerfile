FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /srv

# Dependances d'abord: cette couche est reutilisee tant que requirements.txt ne change pas
COPY requirements.txt .
RUN pip install --default-timeout=120 --retries=8 -r requirements.txt

# Seul le dossier "app" est copie (pas les tests ni les exemples)
COPY app ./app

# Le serveur tourne avec un utilisateur sans droits (pas root)
RUN useradd --create-home --uid 10001 appuser
USER appuser

EXPOSE 8000

# Docker surveille le service; /api/health verifie aussi la connexion a la base
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD python -c "import sys,urllib.request; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=4).status == 200 else 1)"

# Un seul processus: la limitation de debit est en memoire (voir README pour passer a Redis)
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
