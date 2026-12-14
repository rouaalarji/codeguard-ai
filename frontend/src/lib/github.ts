import type { PullRequest } from "../types";
import type { Tone } from "./tones";

/** Codes d'erreur du backend qui demandent de reconnecter GitHub. */
export const RECONNECT_CODES = ["token_invalid", "token_unreadable", "not_connected"];

export function needsReconnect(code: string | null): boolean {
  return code !== null && RECONNECT_CODES.includes(code);
}

export function prState(pr: Pick<PullRequest, "state" | "merged" | "draft">): { label: string; tone: Tone } {
  if (pr.merged) return { label: "Fusionnée", tone: "accent" };
  if (pr.state === "closed") return { label: "Fermée", tone: "slate" };
  if (pr.draft) return { label: "Brouillon", tone: "amber" };
  return { label: "Ouverte", tone: "green" };
}

export const FILE_STATUS: Record<string, { label: string; tone: Tone }> = {
  added: { label: "Ajouté", tone: "green" },
  modified: { label: "Modifié", tone: "sky" },
  renamed: { label: "Renommé", tone: "amber" },
  removed: { label: "Supprimé", tone: "red" },
  changed: { label: "Modifié", tone: "sky" },
  copied: { label: "Copié", tone: "sky" },
};
