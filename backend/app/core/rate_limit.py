"""Limitation de debit par utilisateur (fenetre glissante, en memoire).

Limite connue: l'etat est en memoire, donc valable pour UN processus.
En production avec plusieurs workers, on utiliserait Redis.
"""
import threading
import time
from collections import defaultdict, deque

from fastapi import Depends, HTTPException

from app.api.deps import get_current_user
from app.core.config import settings
from app.models.user import User


class SlidingWindowLimiter:
    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()

    def hit(self, key: str, max_calls: int, window_seconds: int, cost: int = 1) -> None:
        now = time.monotonic()
        with self._lock:
            q = self._hits[key]
            while q and now - q[0] > window_seconds:
                q.popleft()
            if len(q) + cost > max_calls:
                retry_after = max(1, int(window_seconds - (now - q[0]))) if q else window_seconds
                raise HTTPException(
                    status_code=429,
                    detail=f"Trop de requêtes : réessaie dans {retry_after} secondes.",
                    headers={"Retry-After": str(retry_after)},
                )
            q.extend([now] * cost)


analysis_limiter = SlidingWindowLimiter()
github_limiter = SlidingWindowLimiter()


def analysis_rate_limit(user: User = Depends(get_current_user)) -> User:
    """Dependance FastAPI: authentifie l'utilisateur ET limite ses analyses."""
    analysis_limiter.hit(
        str(user.id), settings.analysis_rate_limit, settings.analysis_rate_window_seconds
    )
    return user


def github_rate_limit(user: User = Depends(get_current_user)) -> User:
    """Limite les appels GitHub par utilisateur (protege aussi le quota de l'API GitHub)."""
    github_limiter.hit(
        f"api:{user.id}", settings.github_rate_limit, settings.github_rate_window_seconds
    )
    return user
