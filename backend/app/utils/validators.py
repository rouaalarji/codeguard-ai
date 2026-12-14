"""Validation des entrees: langage, nom de fichier, contenu du code."""
import re
from pathlib import PurePosixPath

SUPPORTED_LANGUAGES = {"python", "javascript", "typescript", "java"}
LANGUAGE_ALIASES = {"py": "python", "js": "javascript", "ts": "typescript"}
EXTENSION_TO_LANGUAGE = {
    ".py": "python",
    ".js": "javascript",
    ".jsx": "javascript",
    ".ts": "typescript",
    ".tsx": "typescript",
    ".java": "java",
}


class ValidationError(Exception):
    """Erreur de validation avec un code HTTP associe."""

    def __init__(self, detail: str, status_code: int = 400):
        super().__init__(detail)
        self.detail = detail
        self.status_code = status_code


def normalize_language(language: str) -> str:
    lang = (language or "").strip().lower()
    lang = LANGUAGE_ALIASES.get(lang, lang)
    if lang not in SUPPORTED_LANGUAGES:
        raise ValidationError(
            f"Langage non supporté : '{language}'. Choix : {', '.join(sorted(SUPPORTED_LANGUAGES))}."
        )
    return lang


def sanitize_filename(name: str | None) -> str:
    """Garde seulement le nom de base (supprime tout chemin) et les caracteres surs.

    '../../etc/passwd.py' -> 'passwd.py'
    'C:\\Users\\x\\app.py' -> 'app.py'
    Le fichier n'est jamais ecrit sur le disque sous ce nom: il sert seulement a l'affichage.
    """
    if not name:
        return "upload"
    unified = name.replace("\\", "/").replace("\x00", "")
    base = PurePosixPath(unified).name
    base = re.sub(r"[^A-Za-z0-9._-]", "_", base).lstrip(".")
    return base[:100] or "upload"


def sanitize_project_name(name: str | None, default: str = "Sans titre") -> str:
    if not name:
        return default
    cleaned = re.sub(r"[\x00-\x1f\x7f]", "", name).strip()
    return cleaned[:200] or default


def language_from_filename(filename: str) -> str:
    ext = PurePosixPath(filename).suffix.lower()
    lang = EXTENSION_TO_LANGUAGE.get(ext)
    if lang is None:
        allowed = ", ".join(sorted(EXTENSION_TO_LANGUAGE))
        raise ValidationError(
            f"Type de fichier non autorisé ({ext or 'sans extension'}). Autorisés : {allowed}.",
            415,
        )
    return lang


def validate_code_text(code: str, max_bytes: int) -> str:
    if "\x00" in code:
        raise ValidationError("Le contenu ressemble à un fichier binaire (octet nul).", 415)
    if len(code.encode("utf-8")) > max_bytes:
        raise ValidationError(f"Code trop grand (maximum {max_bytes // 1000} Ko).", 413)
    if not code.strip():
        raise ValidationError("Le code est vide.", 422)
    return code


def decode_upload(raw: bytes, max_bytes: int) -> str:
    """`raw` doit avoir ete lu avec une limite (max_bytes + 1 octets)."""
    if len(raw) > max_bytes:
        raise ValidationError(f"Fichier trop grand (maximum {max_bytes // 1000} Ko).", 413)
    if b"\x00" in raw:
        raise ValidationError(
            "Fichier binaire refusé : seuls les fichiers texte sont acceptés.", 415
        )
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise ValidationError("Le fichier doit être encodé en UTF-8.", 415) from exc
    return validate_code_text(text, max_bytes)


def validate_repo_path(path: str) -> str:
    """Chemin d'un fichier dans un depot GitHub: relatif, sans '..', sans caracteres dangereux."""
    value = (path or "").strip()
    if not value or len(value) > 500:
        raise ValidationError("Chemin de fichier invalide.")
    if value.startswith("/") or "\\" in value or "\x00" in value or "//" in value:
        raise ValidationError("Chemin de fichier invalide.")
    if any(part in ("", ".", "..") for part in value.split("/")):
        raise ValidationError("Chemin de fichier invalide (segments '.' ou '..' interdits).")
    return value


def validate_ref(ref: str) -> str:
    """Nom de branche, tag ou SHA."""
    value = (ref or "").strip()
    if not re.fullmatch(r"[A-Za-z0-9._/-]{1,200}", value) or ".." in value or value.startswith("/"):
        raise ValidationError("Référence Git invalide.")
    return value
