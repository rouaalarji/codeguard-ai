import { DiffEditor } from "@monaco-editor/react";
import "../editor/monaco-setup";
import { Check, Columns2, Copy, FileText } from "lucide-react";
import { useState } from "react";
import { useCopy } from "../../hooks/useCopy";
import { useTheme } from "../../hooks/useTheme";
import { monacoLanguage } from "../../lib/languages";
import { FullPageSpinner } from "../common/Spinner";
import { defineThemes, monacoTheme } from "../editor/theme";
import { CodeBlock } from "./CodeBlock";

interface CodeComparisonProps {
  original: string;
  corrected: string;
  language: string;
}

type View = "diff" | "text";

const LINE_HEIGHT = 19;

/** Compare le code original et le code corrige suggere (cote a cote), avec bouton "Copier". */
export function CodeComparison({ original, corrected, language }: CodeComparisonProps) {
  const [view, setView] = useState<View>("diff");
  const { copied, copy } = useCopy();
  const { resolved } = useTheme();
  const lines = Math.max(original.split("\n").length, corrected.split("\n").length);
  const height = Math.min(Math.max(lines * LINE_HEIGHT + 28, 90), 340);

  return (
    <div className="overflow-hidden rounded-lg border border-line bg-code">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-2 px-3 py-2">
        <div role="group" aria-label="Mode d'affichage" className="inline-flex rounded-lg bg-surface-3 p-0.5">
          <button
            type="button"
            aria-pressed={view === "diff"}
            onClick={() => setView("diff")}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
              view === "diff" ? "bg-surface text-fg shadow-card" : "text-fg-muted hover:text-fg"
            }`}
          >
            <Columns2 className="size-3.5" aria-hidden="true" /> Comparer
          </button>
          <button
            type="button"
            aria-pressed={view === "text"}
            onClick={() => setView("text")}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
              view === "text" ? "bg-surface text-fg shadow-card" : "text-fg-muted hover:text-fg"
            }`}
          >
            <FileText className="size-3.5" aria-hidden="true" /> Texte
          </button>
        </div>
        <button
          type="button"
          onClick={() => copy(corrected)}
          className="inline-flex items-center gap-1.5 rounded-md bg-tone-green-soft px-2.5 py-1 text-xs font-medium text-tone-green-text ring-1 ring-inset ring-tone-green-ring transition hover:brightness-95"
        >
          {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
          {copied ? "Copié !" : "Copier le code corrigé"}
        </button>
      </div>

      {view === "diff" ? (
        <>
          <div className="grid grid-cols-2 border-b border-line text-xs font-medium">
            <span className="bg-tone-red-soft px-3 py-1.5 text-tone-red-text">Code original</span>
            <span className="bg-tone-green-soft px-3 py-1.5 text-tone-green-text">Code corrigé suggéré</span>
          </div>
          <DiffEditor
            height={height}
            original={original}
            modified={corrected}
            language={monacoLanguage(language)}
            theme={monacoTheme(resolved)}
            beforeMount={defineThemes}
            loading={<FullPageSpinner label="Chargement de la comparaison…" />}
            options={{
              readOnly: true,
              originalEditable: false,
              renderSideBySide: true,
              useInlineViewWhenSpaceIsLimited: true, // vue "fusionnee" si la carte est etroite
              enableSplitViewResizing: false,
              renderOverviewRuler: false,
              minimap: { enabled: false },
              scrollBeyondLastLine: false,
              automaticLayout: true,
              fontSize: 13,
              padding: { top: 8, bottom: 8 },
            }}
          />
          <p className="border-t border-line px-3 py-2 text-[11px] text-fg-subtle">
            Le code original est la ligne signalée ; la correction peut couvrir plus de lignes.
          </p>
        </>
      ) : (
        <div className="space-y-3 p-3">
          <CodeBlock label="Code original" code={original} />
          <CodeBlock label="Code corrigé suggéré" code={corrected} tone="good" />
        </div>
      )}
    </div>
  );
}
