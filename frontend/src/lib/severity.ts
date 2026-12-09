import type { Severity } from "../types";

export const SEVERITIES: Severity[] = ["Critical", "High", "Medium", "Low"];

// Les classes Tailwind sont ecrites en entier (pas de concatenation) pour etre detectees.
export const SEVERITY_STYLES: Record<
  Severity,
  { label: string; badge: string; dot: string; bar: string }
> = {
  Critical: {
    label: "Critique",
    badge: "bg-rose-500/15 text-rose-300 ring-rose-500/30",
    dot: "bg-rose-500",
    bar: "border-l-rose-500",
  },
  High: {
    label: "Élevée",
    badge: "bg-orange-500/15 text-orange-300 ring-orange-500/30",
    dot: "bg-orange-500",
    bar: "border-l-orange-500",
  },
  Medium: {
    label: "Moyenne",
    badge: "bg-amber-500/15 text-amber-300 ring-amber-500/30",
    dot: "bg-amber-500",
    bar: "border-l-amber-500",
  },
  Low: {
    label: "Faible",
    badge: "bg-sky-500/15 text-sky-300 ring-sky-500/30",
    dot: "bg-sky-400",
    bar: "border-l-sky-400",
  },
};

export const CATEGORY_LABELS: Record<string, string> = {
  security: "Sécurité",
  quality: "Qualité",
  performance: "Performance",
  "bug-risk": "Risque de bug",
  syntax: "Syntaxe",
  "best-practice": "Bonnes pratiques",
  duplication: "Duplication",
};

export const CONFIDENCE_LABELS: Record<string, string> = {
  High: "Élevée",
  Medium: "Moyenne",
  Low: "Faible",
};

export function scoreColor(score: number | null): { text: string; stroke: string } {
  if (score === null) return { text: "text-slate-400", stroke: "#64748b" };
  if (score >= 80) return { text: "text-emerald-400", stroke: "#34d399" };
  if (score >= 60) return { text: "text-amber-400", stroke: "#fbbf24" };
  return { text: "text-rose-400", stroke: "#fb7185" };
}
