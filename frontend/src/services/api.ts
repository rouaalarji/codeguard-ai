import axios, { AxiosError } from "axios";

const TOKEN_KEY = "codeguard_token";

/**
 * Stockage du JWT. Compromis connu: localStorage est lisible par du JavaScript injecte (XSS).
 * Un cookie httpOnly serait plus sur; ici on limite le risque (pas de HTML injecte, CSP en prod).
 */
export const tokenStore = {
  get(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(token: string): void {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      /* stockage indisponible */
    }
  },
  clear(): void {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* stockage indisponible */
    }
  },
};

let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "",
  timeout: 120_000, // une analyse avec IA peut etre longue
});

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const isLogin = error.config?.url?.includes("/auth/login");
    if (error.response?.status === 401 && !isLogin) {
      tokenStore.clear();
      onUnauthorized?.();
    }
    return Promise.reject(error);
  },
);

/** Transforme une erreur Axios/FastAPI en message lisible. */
export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      return error.code === "ECONNABORTED"
        ? "Le serveur met trop de temps à répondre. Réessaie dans un instant."
        : "Impossible de joindre le serveur. Vérifie que le backend est lancé.";
    }
    const detail = (error.response.data as { detail?: unknown } | undefined)?.detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) {
      return detail
        .map((d: { loc?: unknown[]; msg?: string }) => {
          const field = Array.isArray(d.loc) ? String(d.loc[d.loc.length - 1]) : "";
          return field ? `${field}: ${d.msg}` : String(d.msg);
        })
        .join(" · ");
    }
    if (error.response.status === 413) return "Le contenu est trop volumineux.";
    return `Erreur du serveur (${error.response.status}).`;
  }
  return "Une erreur inattendue est survenue.";
}

/** Code lisible par machine renvoye par le backend (ex: not_connected, consent_required). */
export function getErrorCode(error: unknown): string | null {
  if (axios.isAxiosError(error)) {
    const code = (error.response?.data as { code?: unknown } | undefined)?.code;
    return typeof code === "string" ? code : null;
  }
  return null;
}

/** Pour les telechargements (reponse "blob"): lit le message d'erreur JSON du serveur. */
export async function getBlobErrorMessage(error: unknown): Promise<string> {
  if (axios.isAxiosError(error) && error.response?.data instanceof Blob) {
    try {
      const detail = JSON.parse(await error.response.data.text())?.detail;
      if (typeof detail === "string") return detail;
    } catch {
      /* corps non JSON */
    }
  }
  return getErrorMessage(error);
}
