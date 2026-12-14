"""Client GitHub en LECTURE SEULE (REST API).

Regles de securite:
- L'URL de base est fixe (settings.github_api_base): jamais fournie par l'utilisateur.
- owner / repo / ref / chemin sont valides AVANT d'etre inseres dans une URL.
- Le token n'apparait dans aucun message d'erreur ni dans aucune reponse.
- Une reponse 401 de GitHub n'est JAMAIS renvoyee telle quelle (409 a la place): sinon le
  frontend croirait que la session CodeGuard a expire et deconnecterait l'utilisateur.
"""
import re
from typing import Any
from urllib.parse import quote

import httpx

from app.core.config import settings
from app.utils.validators import EXTENSION_TO_LANGUAGE

# Remplace par un MockTransport dans les tests (aucun appel reseau reel).
HTTP_TRANSPORT: httpx.BaseTransport | None = None

EXCLUDED_DIRS = {
    "node_modules", "dist", "build", "vendor", ".git", "__pycache__", "venv", ".venv",
    "target", "out", ".next", "coverage", "site-packages",
}
EXCLUDED_SUFFIXES = (".min.js", ".d.ts")
ANALYZABLE_PR_STATUSES = {"added", "modified", "renamed", "changed", "copied"}
MAX_PATCH_CHARS = 100_000


_HUNK_RE = re.compile(r"^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@")


def added_lines_from_patch(patch: str | None) -> set[int]:
    """Numeros (dans le NOUVEAU fichier) des lignes ajoutees par un diff unifie GitHub."""
    added: set[int] = set()
    if not patch:
        return added
    new_line = 0
    for raw in patch.split("\n"):
        match = _HUNK_RE.match(raw)
        if match:
            new_line = int(match.group(1))
            continue
        if raw.startswith("+"):
            added.add(new_line)
            new_line += 1
        elif raw.startswith("-") or raw.startswith("\\"):
            continue  # ligne supprimee / "\ No newline at end of file"
        else:
            new_line += 1  # ligne de contexte
    return added


class GitHubError(Exception):
    """Erreur renvoyee a l'utilisateur (statut HTTP + message + code lisible par le frontend)."""

    def __init__(self, status_code: int, detail: str, code: str = "github_error"):
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail
        self.code = code


def _raise_for_status(resp: httpx.Response) -> None:
    status = resp.status_code
    if status < 400:
        return
    message = ""
    try:
        message = str(resp.json().get("message", ""))
    except (ValueError, AttributeError):
        pass
    if status == 401:
        raise GitHubError(
            409, "Ton token GitHub n'est plus valide : reconnecte ton compte.", "token_invalid"
        )
    if status in (403, 429) and (
        resp.headers.get("x-ratelimit-remaining") == "0" or "rate limit" in message.lower()
    ):
        raise GitHubError(429, "Limite de requêtes GitHub atteinte. Réessaie plus tard.", "rate_limited")
    if status == 403:
        raise GitHubError(
            403,
            "Le token n'a pas la permission nécessaire (lecture de Contents et de Pull requests).",
            "forbidden",
        )
    if status == 404:
        raise GitHubError(
            404,
            "Introuvable sur GitHub : élément inexistant, ou token sans accès à ce dépôt.",
            "not_found",
        )
    raise GitHubError(502, f"GitHub a répondu avec une erreur ({status}).", "upstream_error")


def _has_next(resp: httpx.Response) -> bool:
    return 'rel="next"' in resp.headers.get("link", "")


def language_for_path(path: str) -> str | None:
    dot = path.rfind(".")
    return EXTENSION_TO_LANGUAGE.get(path[dot:].lower()) if dot != -1 else None


def is_analyzable_path(path: str) -> bool:
    lowered = path.lower()
    return language_for_path(path) is not None and not lowered.endswith(EXCLUDED_SUFFIXES)


def filter_tree(tree: dict, max_bytes: int, max_files: int) -> tuple[list[dict], bool]:
    """Garde les fichiers de code analysables (extension, taille, hors dossiers generes)."""
    files = []
    for item in tree.get("tree", []):
        if item.get("type") != "blob":
            continue
        path = item.get("path", "")
        size = item.get("size") or 0
        parts = path.split("/")
        if any(p in EXCLUDED_DIRS for p in parts[:-1]) or not is_analyzable_path(path):
            continue
        if size > max_bytes or size == 0:
            continue
        files.append({"path": path, "size": size, "sha": item.get("sha"), "language": language_for_path(path)})
    files.sort(key=lambda f: f["path"])
    truncated = bool(tree.get("truncated")) or len(files) > max_files
    return files[:max_files], truncated


class GitHubClient:
    def __init__(self, token: str):
        self._client = httpx.Client(
            base_url=settings.github_api_base,
            headers={
                "Authorization": f"Bearer {token}",
                "Accept": "application/vnd.github+json",
                "X-GitHub-Api-Version": "2022-11-28",
                "User-Agent": "CodeGuardAI",
            },
            timeout=settings.github_timeout_seconds,
            transport=HTTP_TRANSPORT,
            follow_redirects=True,  # httpx retire l'en-tete Authorization si l'hote change
            max_redirects=3,
        )

    def close(self) -> None:
        self._client.close()

    def _get(self, path: str, params: dict | None = None, headers: dict | None = None) -> httpx.Response:
        try:
            resp = self._client.get(path, params=params, headers=headers)
        except httpx.HTTPError as exc:
            raise GitHubError(502, "Impossible de joindre GitHub.", "network_error") from exc
        _raise_for_status(resp)
        return resp

    # --- compte ---------------------------------------------------------------------------
    def get_authenticated_user(self) -> tuple[str, list[str]]:
        resp = self._get("/user")
        login = resp.json().get("login")
        if not login:
            raise GitHubError(502, "Réponse GitHub inattendue.", "upstream_error")
        scopes = [s.strip() for s in resp.headers.get("x-oauth-scopes", "").split(",") if s.strip()]
        return login, scopes

    # --- depots ---------------------------------------------------------------------------
    def list_repositories(self, page: int, per_page: int) -> tuple[list[dict[str, Any]], bool]:
        resp = self._get(
            "/user/repos",
            params={
                "per_page": per_page,
                "page": page,
                "sort": "updated",
                "affiliation": "owner,collaborator,organization_member",
            },
        )
        return resp.json(), _has_next(resp)

    def get_repository(self, owner: str, repo: str) -> dict[str, Any]:
        return self._get(f"/repos/{owner}/{repo}").json()

    def list_tree(self, owner: str, repo: str, ref: str) -> dict[str, Any]:
        resp = self._get(f"/repos/{owner}/{repo}/git/trees/{quote(ref, safe='')}", params={"recursive": "1"})
        return resp.json()

    def read_file(self, owner: str, repo: str, path: str, ref: str | None, max_bytes: int) -> bytes:
        """Telecharge un fichier en flux et s'arrete si la taille depasse max_bytes."""
        url = f"/repos/{owner}/{repo}/contents/{quote(path, safe='/')}"
        try:
            with self._client.stream(
                "GET", url,
                params={"ref": ref} if ref else None,
                headers={"Accept": "application/vnd.github.raw+json"},
            ) as resp:
                if resp.status_code >= 400:
                    resp.read()
                    _raise_for_status(resp)
                declared = resp.headers.get("content-length", "")
                if declared.isdigit() and int(declared) > max_bytes:
                    raise GitHubError(413, f"Fichier trop grand (maximum {max_bytes // 1000} Ko).", "too_large")
                chunks, total = [], 0
                for chunk in resp.iter_bytes():
                    total += len(chunk)
                    if total > max_bytes:
                        raise GitHubError(413, f"Fichier trop grand (maximum {max_bytes // 1000} Ko).", "too_large")
                    chunks.append(chunk)
                return b"".join(chunks)
        except httpx.HTTPError as exc:
            raise GitHubError(502, "Impossible de joindre GitHub.", "network_error") from exc

    # --- Pull Requests --------------------------------------------------------------------
    def list_pulls(self, owner: str, repo: str, state: str, page: int, per_page: int) -> tuple[list[dict], bool]:
        resp = self._get(
            f"/repos/{owner}/{repo}/pulls",
            params={"state": state, "page": page, "per_page": per_page, "sort": "updated", "direction": "desc"},
        )
        return resp.json(), _has_next(resp)

    def get_pull(self, owner: str, repo: str, number: int) -> dict[str, Any]:
        return self._get(f"/repos/{owner}/{repo}/pulls/{number}").json()

    def list_pull_files(self, owner: str, repo: str, number: int, max_files: int) -> tuple[list[dict], bool]:
        files: list[dict] = []
        page = 1
        while True:
            resp = self._get(
                f"/repos/{owner}/{repo}/pulls/{number}/files", params={"per_page": 100, "page": page}
            )
            files.extend(resp.json())
            more = _has_next(resp)
            if len(files) >= max_files:
                return files[:max_files], more or len(files) > max_files
            if not more:
                return files, False
            page += 1
