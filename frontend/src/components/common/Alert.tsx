import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import type { ReactNode } from "react";

type Tone = "error" | "warning" | "info" | "success";

const TONES: Record<Tone, { box: string; icon: ReactNode }> = {
  error: {
    box: "border-rose-500/30 bg-rose-500/10 text-rose-200",
    icon: <XCircle className="mt-0.5 size-4 shrink-0 text-rose-400" aria-hidden="true" />,
  },
  warning: {
    box: "border-amber-500/30 bg-amber-500/10 text-amber-200",
    icon: <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-400" aria-hidden="true" />,
  },
  info: {
    box: "border-azure-500/30 bg-azure-500/10 text-sky-200",
    icon: <Info className="mt-0.5 size-4 shrink-0 text-azure-400" aria-hidden="true" />,
  },
  success: {
    box: "border-emerald-500/30 bg-emerald-500/10 text-emerald-200",
    icon: <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-400" aria-hidden="true" />,
  },
};

export function Alert({ tone = "info", children }: { tone?: Tone; children: ReactNode }) {
  const t = TONES[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex gap-3 rounded-xl border px-4 py-3 text-sm leading-relaxed ${t.box}`}
    >
      {t.icon}
      <div className="min-w-0">{children}</div>
    </div>
  );
}
