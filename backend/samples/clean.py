"""Exemple de code propre."""
import hashlib
import secrets


def make_token() -> str:
    return secrets.token_urlsafe(32)


def checksum(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()
