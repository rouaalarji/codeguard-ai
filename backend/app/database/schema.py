"""Mise a niveau legere du schema au demarrage (sans perdre de donnees).

`Base.metadata.create_all()` cree les tables manquantes mais ne modifie jamais une table existante.
Si la base a ete creee par une ancienne version du projet, on ajoute ici les colonnes manquantes.
Pour un projet en production avec beaucoup d'evolutions, on utiliserait Alembic.
"""
from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine

# table -> [(colonne, definition SQL)] ; valeurs CONSTANTES (jamais issues d'une saisie utilisateur)
COLUMN_ADDITIONS: dict[str, list[tuple[str, str]]] = {
    "analyses": [
        ("security_score", "FLOAT"),
        ("ai_mode", "VARCHAR(30) NOT NULL DEFAULT 'disabled'"),
        ("summary", "TEXT"),
        ("source_code", "TEXT"),
    ],
}


def ensure_schema(engine: Engine) -> list[str]:
    """Ajoute les colonnes manquantes. Retourne la liste des colonnes ajoutees ("table.colonne")."""
    inspector = inspect(engine)
    added: list[str] = []
    with engine.begin() as conn:
        for table, columns in COLUMN_ADDITIONS.items():
            if not inspector.has_table(table):
                continue
            existing = {c["name"] for c in inspector.get_columns(table)}
            for name, definition in columns:
                if name not in existing:
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {name} {definition}"))
                    added.append(f"{table}.{name}")
    return added
