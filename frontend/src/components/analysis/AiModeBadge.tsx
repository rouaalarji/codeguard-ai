import type { AiMode } from "../../types";

const MODES: Record<AiMode, { label: string; cls: string }> = {
  live: { label: "IA active", cls: "bg-brand-500/15 text-brand-300 ring-brand-500/30" },
  demo: { label: "Mode démo", cls: "bg-amber-500/15 text-amber-300 ring-amber-500/30" },
  disabled: { label: "Statique seulement", cls: "bg-slate-500/15 text-slate-300 ring-slate-500/30" },
  failed: { label: "IA indisponible", cls: "bg-rose-500/15 text-rose-300 ring-rose-500/30" },
  skipped_too_large: { label: "IA ignorée (code long)", cls: "bg-slate-500/15 text-slate-300 ring-slate-500/30" },
};

export function AiModeBadge({ mode }: { mode: AiMode }) {
  const m = MODES[mode] ?? MODES.disabled;
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${m.cls}`}>
      {m.label}
    </span>
  );
}
