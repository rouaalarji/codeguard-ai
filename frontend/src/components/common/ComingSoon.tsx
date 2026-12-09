import type { LucideIcon } from "lucide-react";

export function ComingSoon({
  icon: Icon,
  title,
  description,
  day,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  day: string;
}) {
  return (
    <div className="animate-fade-up flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-ink-900/60 px-6 py-20 text-center">
      <div className="mb-4 rounded-2xl bg-ink-800 p-4 ring-1 ring-line">
        <Icon className="size-7 text-brand-400" aria-hidden="true" />
      </div>
      <h1 className="text-xl font-semibold text-white">{title}</h1>
      <p className="mt-2 max-w-md text-sm text-slate-400">{description}</p>
      <span className="mt-5 rounded-full bg-brand-500/10 px-3 py-1 text-xs font-medium text-brand-300 ring-1 ring-brand-500/30">
        Prévu {day}
      </span>
    </div>
  );
}
