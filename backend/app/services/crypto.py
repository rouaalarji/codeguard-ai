"""Chiffrement des tokens GitHub avant stockage (Fernet = AES-128-CBC + HMAC).

Le token n'est jamais stocke en clair, jamais renvoye au frontend et jamais journalise.
"""
import base64

from cryptography.fernet import Fernet, InvalidToken
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

from app.core.config import settings


class EncryptionConfigError(Exception):
    """GITHUB_TOKEN_ENCRYPTION_KEY est invalide."""


class TokenDecryptionError(Exception):
    """Le token stocke ne peut plus etre dechiffre (cle changee, donnees corrompues)."""


def _fernet() -> Fernet:
    explicit = settings.github_token_encryption_key.strip()
    if explicit:
        try:
            return Fernet(explicit.encode())
        except (ValueError, TypeError) as exc:
            raise EncryptionConfigError("GITHUB_TOKEN_ENCRYPTION_KEY n'est pas une cle Fernet valide.") from exc
    derived = HKDF(
        algorithm=hashes.SHA256(), length=32, salt=None, info=b"codeguard-github-token-v1"
    ).derive(settings.secret_key.encode("utf-8"))
    return Fernet(base64.urlsafe_b64encode(derived))


def encrypt_token(token: str) -> str:
    return _fernet().encrypt(token.encode("utf-8")).decode("utf-8")


def decrypt_token(ciphertext: str) -> str:
    try:
        return _fernet().decrypt(ciphertext.encode("utf-8")).decode("utf-8")
    except (InvalidToken, ValueError) as exc:
        raise TokenDecryptionError("Token illisible") from exc
