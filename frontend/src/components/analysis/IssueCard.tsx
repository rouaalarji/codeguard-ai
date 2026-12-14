import { ChevronDown, CornerDownRight, Lightbulb, ShieldQuestion, Wrench } from "lucide-react";
import { useState } from "react";
import { CATEGORY_LABELS, CONFIDENCE_LABELS, SEVERITY_STYLES } from "../../lib/severity";
import type { Finding, ReviewFinding } from "../../types";
import { SeverityBadge } from "../common/SeverityBadge";
import { CodeBlock } from "./CodeBlock";
import { CodeComparison } from "./CodeComparison";

interface IssueCardProps {
  finding: Finding | ReviewFinding;
  onGoToLine?: (line: number) => void;
  defaultOpen?: boolean;
  language?: string;
}

const TOOL_NAMES: Record<string, string> = { ruff: "Ruff", bandit: "Bandit" };

/** Distingue clairement un resultat d'outil statique d'une suggestion de l'IA. */
function SourceBadge({ source }: { source: Finding["source"] }) {
  if (source === "ai") {
    return (
      <span
        title="Suggestion générée par l'IA, non confirmée par un outil d'analyse statique"
        className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-accent-ring/60 bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-accent-text"
      >
        <ShieldQuestion className="size-3.5" aria-hidden="true" />
        Suggestion IA · potentiel
      </span>
    );
  }
  return (
    <span
      title="Détecté par un outil d'analyse statique"
      className="inline-flex items-center gap-1.5 rounded-full bg-tone-green-soft px-2.5 py-0.5 text-xs font-medium text-tone-green-text ring-1 ring-inset ring-tone-green-ring"
    >
      Outil statique · {TOOL_NAMES[source] ?? source}
    </span>
  );
}

export function IssueCard({ finding: f, onGoToLine, defaultOpen = false, language = "plaintext" }: IssueCardProps) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = `issue-${f.id}`;
  // Dans une revue de Pull Request: la remarque porte-t-elle sur une ligne ajoutee par la PR ?
  const inDiff = (f as Partial<ReviewFinding>).in_diff;
  const category = CATEGORY_LABELS[f.category] ?? f.category;

  return (
    <article
      className={`animate-fade-up rounded-xl border border-line border-l-4 bg-surface shadow-card ${SEVERITY_STYLES[f.severity].bar}`}
    >
      <div className="flex items-start gap-3 p-4">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={panelId}
          className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent-ring"
        >
          <div className="flex flex-wrap items-center gap-2">
            <SeverityBadge severity={f.severity} />
            <SourceBadge source={f.source} />
            {inDiff !== undefined && (
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
                  inDiff ? "bg-accent-soft text-accent-text ring-accent-soft-strong" : "bg-surface-2 text-fg-muted ring-line"
                }`}
              >
                {inDiff ? "Ligne ajoutée par la PR" : "Déjà présent avant la PR"}
              </span>
            )}
            <span className="text-xs text-fg-subtle">{category}</span>
          </div>
          <h3 className="mt-2 text-[15px] font-medium leading-snug text-fg">{f.title}</h3>
        </button>
        <div className="flex shrink-0 items-center gap-1">
          {f.line_number !== null && (
            <button
              type="button"
              onClick={() => onGoToLine?.(f.line_number as number)}
              className="inline-flex items-center gap-1 rounded-lg bg-surface px-2.5 py-1.5 text-xs font-medium text-fg-muted ring-1 ring-inset ring-line transition hover:bg-surface-2 hover:text-fg focus-visible:outline-2 focus-visible:outline-accent-ring"
              aria-label={`Aller à la ligne ${f.line_number}`}
            >
              <CornerDownRight className="size-3.5" aria-hidden="true" />
              Ligne {f.line_number}
            </button>
          )}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Réduire" : "Développer"}
            className="rounded-lg p-1.5 text-fg-muted transition hover:bg-surface-2 hover:text-fg"
          >
            <ChevronDown className={`size-4 transition ${open ? "rotate-180" : ""}`} aria-hidden="true" />
          </button>
        </div>
      </div>

      {open && (
        <div id={panelId} className="space-y-4 border-t border-line px-4 pb-4 pt-4">
          <p className="whitespace-pre-line text-sm leading-relaxed text-fg-muted">{f.description}</p>

          {f.source === "ai" && (
            <p className="text-xs text-accent-text">
              Problème potentiel proposé par l'IA : vérifie-le avant de modifier ton code.
            </p>
          )}

          {f.recommendation && (
            <div className="flex gap-3 rounded-lg bg-accent-soft p-3.5 ring-1 ring-inset ring-accent-soft-strong">
              <Lightbulb className="mt-0.5 size-4 shrink-0 text-accent-text" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-accent-text">Recommandation</p>
                <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-fg">{f.recommendation}</p>
              </div>
            </div>
          )}

          {(f.original_code || f.corrected_code) && (
            <div className="space-y-3">
              {f.original_code && f.corrected_code ? (
                <CodeComparison original={f.original_code} corrected={f.corrected_code} language={language} />
              ) : (
                <>
                  {f.original_code && <CodeBlock label="Code original" code={f.original_code} />}
                  {f.corrected_code && (
                    <CodeBlock label="Code corrigé suggéré" code={f.corrected_code} tone="good" copyable />
                  )}
                </>
              )}
              {f.corrected_code && (
                <p className="flex items-center gap-1.5 text-xs text-fg-subtle">
                  <Wrench className="size-3.5" aria-hidden="true" />
                  Ton code d'origine n'est jamais modifié automatiquement.
                </p>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-subtle">
            {f.rule_id && <span>Règle : {f.rule_id}</span>}
            {f.confidence && (
              <span>
                Confiance{f.source === "ai" ? " (estimée par l'IA)" : " de l'outil"} :{" "}
                {CONFIDENCE_LABELS[f.confidence] ?? f.confidence}
              </span>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
