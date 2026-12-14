// Classes Tailwind ecrites en entier (pas de concatenation) pour etre detectees a la compilation.
export type Tone = "red" | "orange" | "amber" | "green" | "sky" | "slate" | "accent";

/** Pastille / badge: fond teinte + texte + anneau fin */
export const TONE_BADGE: Record<Tone, string> = {
  red: "bg-tone-red-soft text-tone-red-text ring-tone-red-ring",
  orange: "bg-tone-orange-soft text-tone-orange-text ring-tone-orange-ring",
  amber: "bg-tone-amber-soft text-tone-amber-text ring-tone-amber-ring",
  green: "bg-tone-green-soft text-tone-green-text ring-tone-green-ring",
  sky: "bg-tone-sky-soft text-tone-sky-text ring-tone-sky-ring",
  slate: "bg-tone-slate-soft text-tone-slate-text ring-tone-slate-ring",
  accent: "bg-accent-soft text-accent-text ring-accent-soft-strong",
};

/** Encadre (alertes): bordure + fond teinte */
export const TONE_BOX: Record<Tone, string> = {
  red: "border-tone-red-ring bg-tone-red-soft",
  orange: "border-tone-orange-ring bg-tone-orange-soft",
  amber: "border-tone-amber-ring bg-tone-amber-soft",
  green: "border-tone-green-ring bg-tone-green-soft",
  sky: "border-tone-sky-ring bg-tone-sky-soft",
  slate: "border-tone-slate-ring bg-tone-slate-soft",
  accent: "border-accent-soft-strong bg-accent-soft",
};

export const TONE_TEXT: Record<Tone, string> = {
  red: "text-tone-red-text",
  orange: "text-tone-orange-text",
  amber: "text-tone-amber-text",
  green: "text-tone-green-text",
  sky: "text-tone-sky-text",
  slate: "text-tone-slate-text",
  accent: "text-accent-text",
};

export const TONE_DOT: Record<Tone, string> = {
  red: "bg-tone-red",
  orange: "bg-tone-orange",
  amber: "bg-tone-amber",
  green: "bg-tone-green",
  sky: "bg-tone-sky",
  slate: "bg-tone-slate",
  accent: "bg-accent",
};
