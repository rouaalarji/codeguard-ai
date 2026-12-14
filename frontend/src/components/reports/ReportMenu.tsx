import { ChevronDown, Download, FileText } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { getBlobErrorMessage } from "../../services/api";
import { downloadReport } from "../../services/reports";
import type { ReportFormat, ReportKind } from "../../services/reports";
import { Button } from "../common/Button";
import { Spinner } from "../common/Spinner";

const OPTIONS: { format: ReportFormat; label: string; hint: string }[] = [
  { format: "markdown", label: "Markdown", hint: ".md, à coller dans un dépôt ou un ticket" },
  { format: "pdf", label: "PDF", hint: ".pdf, à partager ou imprimer" },
];

/** Menu "Rapport": telecharge le rapport au format Markdown ou PDF. */
export function ReportMenu({ kind, id }: { kind: ReportKind; id: number }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<ReportFormat | null>(null);
  const [error, setError] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function choose(format: ReportFormat) {
    setBusy(format);
    setError(null);
    try {
      await downloadReport(kind, id, format);
      setOpen(false);
    } catch (err) {
      setError(await getBlobErrorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div ref={box} className="relative">
      <Button variant="secondary" onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open} icon={<Download className="size-4" />}>
        Rapport
        <ChevronDown className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </Button>
      {open && (
        <div role="menu" aria-label="Format du rapport" className="animate-fade-in absolute right-0 z-20 mt-2 w-72 rounded-xl border border-line bg-surface p-1.5 shadow-pop">
          {OPTIONS.map((o) => (
            <button
              key={o.format}
              type="button"
              role="menuitem"
              disabled={busy !== null}
              onClick={() => choose(o.format)}
              className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-surface-2 disabled:opacity-60"
            >
              <span className="mt-0.5 text-fg-subtle">
                {busy === o.format ? <Spinner className="size-4" /> : <FileText className="size-4" aria-hidden="true" />}
              </span>
              <span>
                <span className="block text-sm font-medium text-fg">{o.label}</span>
                <span className="block text-xs text-fg-subtle">{o.hint}</span>
              </span>
            </button>
          ))}
          {error && (
            <p role="alert" className="px-3 pb-2 pt-1 text-xs text-tone-red-text">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
