import { ArrowRight, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { formatDate } from "../../lib/format";
import { languageLabel } from "../../lib/languages";
import { SEVERITIES, SEVERITY_STYLES, scoreColor } from "../../lib/severity";
import type { AnalysisSummary } from "../../types";
import { AiModeBadge } from "./AiModeBadge";

interface AnalysisTableProps {
  analyses: AnalysisSummary[];
  /** Si fourni, une colonne "Supprimer" avec confirmation en ligne est affichee. */
  onDelete?: (analysis: AnalysisSummary) => Promise<void>;
}

function IssueSummary({ analysis }: { analysis: AnalysisSummary }) {
  const parts = SEVERITIES.filter((s) => (analysis.severity_counts[s] ?? 0) > 0);
  const label = parts.map((s) => `${analysis.severity_counts[s]} ${SEVERITY_STYLES[s].label.toLowerCase()}`).join(", ");
  return (
    <div className="flex items-center gap-2" aria-label={`${analysis.total_issues} problèmes${label ? ` : ${label}` : ""}`}>
      <span className="tabular-nums text-fg">{analysis.total_issues}</span>
      <span className="flex items-center gap-1.5" aria-hidden="true">
        {parts.map((s) => (
          <span key={s} className="inline-flex items-center gap-1 text-xs text-fg-muted">
            <span className={`size-1.5 rounded-full ${SEVERITY_STYLES[s].dot}`} />
            {analysis.severity_counts[s]}
          </span>
        ))}
      </span>
    </div>
  );
}

export function AnalysisTable({ analyses, onDelete }: AnalysisTableProps) {
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  async function confirmDelete(analysis: AnalysisSummary) {
    if (!onDelete) return;
    setBusyId(analysis.id);
    try {
      await onDelete(analysis);
    } finally {
      setBusyId(null);
      setConfirmId(null);
    }
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-surface shadow-card">
      <table className="w-full min-w-[44rem] text-left text-sm">
        <caption className="sr-only">Liste des analyses</caption>
        <thead className="border-b border-line bg-surface-2 text-xs font-medium uppercase tracking-wide text-fg-subtle">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">Projet</th>
            <th scope="col" className="px-4 py-3 font-medium">Langage</th>
            <th scope="col" className="px-4 py-3 font-medium">Score</th>
            <th scope="col" className="px-4 py-3 font-medium">Problèmes</th>
            <th scope="col" className="px-4 py-3 font-medium">Mode</th>
            <th scope="col" className="px-4 py-3 font-medium">Date</th>
            <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {analyses.map((a) => {
            const confirming = confirmId === a.id;
            const busy = busyId === a.id;
            return (
              <tr key={a.id} className="transition hover:bg-surface-2">
                <td className="max-w-56 truncate px-4 py-3 font-medium text-fg">
                  <Link to={`/analysis/${a.id}`} className="hover:text-accent-hover">
                    {a.project_name}
                  </Link>
                </td>
                <td className="px-4 py-3 text-fg-muted">{languageLabel(a.language)}</td>
                <td className={`px-4 py-3 font-semibold tabular-nums ${scoreColor(a.quality_score).text}`}>
                  {a.quality_score === null ? "—" : Math.round(a.quality_score)}
                </td>
                <td className="px-4 py-3"><IssueSummary analysis={a} /></td>
                <td className="px-4 py-3"><AiModeBadge mode={a.ai_mode} /></td>
                <td className="whitespace-nowrap px-4 py-3 text-fg-muted">{formatDate(a.created_at)}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1">
                    {confirming ? (
                      <div role="group" aria-label={`Confirmer la suppression de ${a.project_name}`} className="flex items-center gap-1.5">
                        <span className="text-xs text-fg-muted">Supprimer ?</span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => confirmDelete(a)}
                          className="rounded-md bg-tone-red-soft px-2.5 py-1 text-xs font-medium text-tone-red-text ring-1 ring-inset ring-tone-red-ring transition hover:brightness-95 disabled:opacity-50"
                        >
                          {busy ? "…" : "Oui"}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setConfirmId(null)}
                          className="rounded-md px-2.5 py-1 text-xs font-medium text-fg-muted ring-1 ring-inset ring-line transition hover:bg-surface-3 disabled:opacity-50"
                        >
                          Annuler
                        </button>
                      </div>
                    ) : (
                      <>
                        {onDelete && (
                          <button
                            type="button"
                            onClick={() => setConfirmId(a.id)}
                            aria-label={`Supprimer l'analyse ${a.project_name}`}
                            className="rounded-lg p-1.5 text-fg-subtle transition hover:bg-tone-red-soft hover:text-tone-red-text"
                          >
                            <Trash2 className="size-4" aria-hidden="true" />
                          </button>
                        )}
                        <Link
                          to={`/analysis/${a.id}`}
                          aria-label={`Ouvrir l'analyse ${a.project_name}`}
                          className="inline-flex rounded-lg p-1.5 text-fg-muted transition hover:bg-surface-3 hover:text-fg"
                        >
                          <ArrowRight className="size-4" aria-hidden="true" />
                        </Link>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
