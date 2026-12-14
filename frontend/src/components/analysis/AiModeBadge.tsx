import { TONE_BADGE } from "../../lib/tones";
import type { Tone } from "../../lib/tones";
import type { AiMode } from "../../types";

const MODES: Record<AiMode, { label: string; tone: Tone }> = {
  live: { label: "IA active", tone: "accent" },
  demo: { label: "Mode démo", tone: "amber" },
  disabled: { label: "Statique seulement", tone: "slate" },
  failed: { label: "IA indisponible", tone: "red" },
  skipped_too_large: { label: "IA ignorée (code long)", tone: "slate" },
};

export function AiModeBadge({ mode }: { mode: AiMode }) {
  const m = MODES[mode] ?? MODES.disabled;
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${TONE_BADGE[m.tone]}`}>
      {m.label}
    </span>
  );
}
