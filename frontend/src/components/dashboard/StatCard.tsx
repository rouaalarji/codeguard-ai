import type { LucideIcon } from "lucide-react";

type Tone = "default" | "danger" | "good" | "warn";

const TONES: Record<Tone, { icon: string; value: string }> = {
  default: { icon: "bg-brand-500/15 text-brand-300 ring-brand-500/25", value: "text-white" },
  danger: { icon: "bg-rose-500/15 text-rose-300 ring-rose-500/25", value: "text-rose-300" },
  good: { icon: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/25", value: "text-emerald-300" },
  warn: { icon: "bg-amber-500/15 text-amber-300 ring-amber-500/25", value: "text-amber-300" },
};

interface StatCardProps {
  icon: LucideIcon;
  label: string;
  value: string | number;
  hint?: string;
  tone?: Tone;
}

export function StatCard({ icon: Icon, label, value, hint, tone = "default" }: StatCardProps) {
  const t = TONES[tone];
  return (
    <div className="animate-fade-up rounded-2xl border border-line bg-ink-900/80 p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">{label}</p>
        <span className={`grid size-9 place-items-center rounded-xl ring-1 ring-inset ${t.icon}`}>
          <Icon className="size-[18px]" aria-hidden="true" />
        </span>
      </div>
      <p className={`mt-3 text-3xl font-semibold tabular-nums tracking-tight ${t.value}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}
