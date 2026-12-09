import { SearchX } from "lucide-react";
import { useMemo, useState } from "react";
import { SEVERITIES, SEVERITY_STYLES } from "../../lib/severity";
import type { Finding, Severity } from "../../types";
import { IssueCard } from "./IssueCard";

type SourceFilter = "all" | "static" | "ai";

const SOURCE_OPTIONS: { value: SourceFilter; label: string }[] = [
  { value: "all", label: "Tous" },
  { value: "static", label: "Outils statiques" },
  { value: "ai", label: "Suggestions IA" },
];

export function IssueList({
  findings,
  onGoToLine,
  language,
}: {
  findings: Finding[];
  onGoToLine?: (line: number) => void;
  language?: string;
}) {
  const [severities, setSeverities] = useState<Set<Severity>>(new Set());
  const [source, setSource] = useState<SourceFilter>("all");

  const visible = useMemo(
    () =>
      findings.filter((f) => {
        if (severities.size > 0 && !severities.has(f.severity)) return false;
        if (source === "ai") return f.source === "ai";
        if (source === "static") return f.source !== "ai";
        return true;
      }),
    [findings, severities, source],
  );

  function toggle(sev: Severity) {
    setSeverities((prev) => {
      const next = new Set(prev);
      if (next.has(sev)) next.delete(sev);
      else next.add(sev);
      return next;
    });
  }

  return (
    <section aria-label="Problèmes détectés">
      <div className="mb-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrer par gravité">
          {SEVERITIES.map((sev) => {
            const count = findings.filter((f) => f.severity === sev).length;
            const active = severities.has(sev);
            return (
              <button
                key={sev}
                type="button"
                onClick={() => toggle(sev)}
                aria-pressed={active}
                disabled={count === 0}
                className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium ring-1 ring-inset transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  active ? SEVERITY_STYLES[sev].badge : "bg-ink-850 text-slate-400 ring-line hover:text-white"
                }`}
              >
                <span className={`size-1.5 rounded-full ${SEVERITY_STYLES[sev].dot}`} aria-hidden="true" />
                {SEVERITY_STYLES[sev].label}
                <span className="tabular-nums opacity-70">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="inline-flex rounded-xl bg-ink-850 p-1 ring-1 ring-inset ring-line" role="group" aria-label="Filtrer par origine">
          {SOURCE_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => setSource(o.value)}
              aria-pressed={source === o.value}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                source === o.value ? "bg-ink-600 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      <p className="mb-3 text-xs text-slate-500" aria-live="polite">
        {visible.length} problème{visible.length > 1 ? "s" : ""} affiché{visible.length > 1 ? "s" : ""} sur {findings.length}
      </p>

      {visible.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-line py-12 text-center text-sm text-slate-400">
          <SearchX className="mb-3 size-6 text-slate-500" aria-hidden="true" />
          {findings.length === 0 ? "Aucun problème détecté. Beau travail !" : "Aucun problème ne correspond à ces filtres."}
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((f, i) => (
            <IssueCard key={f.id} finding={f} onGoToLine={onGoToLine} defaultOpen={i === 0} language={language} />
          ))}
        </div>
      )}
    </section>
  );
}
