import type { Severity } from "../types";
import type { Tone } from "./tones";

export const SEVERITIES: Severity[] = ["Critical", "High", "Medium", "Low"];

export const SEVERITY_TONE: Record<Severity, Tone> = {
  Critical: "red",
  High: "orange",
  Medium: "amber",
  Low: "sky",
};

// Classes ecrites en entier pour Tailwind
export const SEVERITY_STYLES: Record<
  Severity,
  { label: string; badge: string; dot: string; bar: string; cssVar: string }
> = {
  Critical: {
    label: "Critique",
    badge: "bg-tone-red-soft text-tone-red-text ring-tone-red-ring",
    dot: "bg-tone-red",
    bar: "border-l-tone-red",
    cssVar: "var(--tone-red)",
  },
  High: {
    label: "Élevée",
    badge: "bg-tone-orange-soft text-tone-orange-text ring-tone-orange-ring",
    dot: "bg-tone-orange",
    bar: "border-l-tone-orange",
    cssVar: "var(--tone-orange)",
  },
  Medium: {
    label: "Moyenne",
    badge: "bg-tone-amber-soft text-tone-amber-text ring-tone-amber-ring",
    dot: "bg-tone-amber",
    bar: "border-l-tone-amber",
    cssVar: "var(--tone-amber)",
  },
  Low: {
    label: "Faible",
    badge: "bg-tone-sky-soft text-tone-sky-text ring-tone-sky-ring",
    dot: "bg-tone-sky",
    bar: "border-l-tone-sky",
    cssVar: "var(--tone-sky)",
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

export function scoreColor(score: number | null): { text: string; stroke: string; tone: Tone } {
  if (score === null) return { text: "text-fg-subtle", stroke: "var(--tone-slate)", tone: "slate" };
  if (score >= 80) return { text: "text-tone-green-text", stroke: "var(--tone-green)", tone: "green" };
  if (score >= 60) return { text: "text-tone-amber-text", stroke: "var(--tone-amber)", tone: "amber" };
  return { text: "text-tone-red-text", stroke: "var(--tone-red)", tone: "red" };
}
