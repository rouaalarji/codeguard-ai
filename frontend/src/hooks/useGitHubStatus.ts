import { useCallback, useEffect, useState } from "react";
import { getGitHubStatus } from "../services/github";
import { getErrorMessage } from "../services/api";
import type { GitHubStatus } from "../types";

/** Etat de la connexion GitHub de l'utilisateur (sans appeler GitHub). */
export function useGitHubStatus() {
  const [status, setStatus] = useState<GitHubStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setStatus(await getGitHubStatus());
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { status, setStatus, error, refresh, loading: status === null && error === null };
}
