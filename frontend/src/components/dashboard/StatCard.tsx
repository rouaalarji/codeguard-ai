import type { LucideIcon } from "lucide-react";
import { TONE_BADGE, TONE_TEXT } from "../../lib/tones";
import type { Tone } from "../../lib/tones";

interface StatCardProps {
  icon: LucideIcon;
  label: string;
  value: string | number;
  hint?: string;
  tone?: Tone;
}

export function StatCard({ icon: Icon, label, value, hint, tone = "accent" }: StatCardProps) {
  return (
    <div className="animate-fade-up rounded-xl border border-line bg-surface p-5 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-fg-muted">{label}</p>
        <span className={`grid size-8 shrink-0 place-items-center rounded-lg ring-1 ring-inset ${TONE_BADGE[tone]}`}>
          <Icon className="size-4" aria-hidden="true" />
        </span>
      </div>
      <p className={`mt-3 text-[32px] font-semibold leading-none tabular-nums tracking-tight ${tone === "accent" ? "text-fg" : TONE_TEXT[tone]}`}>
        {value}
      </p>
      {hint && <p className="mt-2 text-xs text-fg-subtle">{hint}</p>}
    </div>
  );
}
