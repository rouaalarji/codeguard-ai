import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import type { ReactNode } from "react";
import { TONE_BOX, TONE_TEXT } from "../../lib/tones";
import type { Tone } from "../../lib/tones";

type Kind = "error" | "warning" | "info" | "success";

const KINDS: Record<Kind, { tone: Tone; icon: ReactNode }> = {
  error: { tone: "red", icon: <XCircle className="size-[18px]" aria-hidden="true" /> },
  warning: { tone: "amber", icon: <AlertTriangle className="size-[18px]" aria-hidden="true" /> },
  info: { tone: "slate", icon: <Info className="size-[18px]" aria-hidden="true" /> },
  success: { tone: "green", icon: <CheckCircle2 className="size-[18px]" aria-hidden="true" /> },
};

export function Alert({ tone = "info", children }: { tone?: Kind; children: ReactNode }) {
  const k = KINDS[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex gap-3 rounded-lg border px-4 py-3 text-sm leading-relaxed text-fg ${TONE_BOX[k.tone]}`}
    >
      <span className={`mt-0.5 shrink-0 ${TONE_TEXT[k.tone]}`}>{k.icon}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
