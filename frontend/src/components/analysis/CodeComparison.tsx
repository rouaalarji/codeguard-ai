import { DiffEditor } from "@monaco-editor/react";
import { Check, Columns2, Copy, FileText } from "lucide-react";
import { useState } from "react";
import { useCopy } from "../../hooks/useCopy";
import { monacoLanguage } from "../../lib/languages";
import { FullPageSpinner } from "../common/Spinner";
import { defineTheme, THEME_NAME } from "../editor/theme";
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
  const lines = Math.max(original.split("\n").length, corrected.split("\n").length);
  const height = Math.min(Math.max(lines * LINE_HEIGHT + 28, 90), 340);

  return (
    <div className="overflow-hidden rounded-lg border border-line bg-[#0b1020]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-ink-800 px-3 py-2">
        <div role="group" aria-label="Mode d'affichage" className="inline-flex rounded-lg bg-ink-900 p-0.5 ring-1 ring-inset ring-line">
          <button
            type="button"
            aria-pressed={view === "diff"}
            onClick={() => setView("diff")}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
              view === "diff" ? "bg-ink-600 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            <Columns2 className="size-3.5" aria-hidden="true" /> Comparer
          </button>
          <button
            type="button"
            aria-pressed={view === "text"}
            onClick={() => setView("text")}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
              view === "text" ? "bg-ink-600 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            <FileText className="size-3.5" aria-hidden="true" /> Texte
          </button>
        </div>
        <button
          type="button"
          onClick={() => copy(corrected)}
          className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300 ring-1 ring-inset ring-emerald-500/30 transition hover:bg-emerald-500/20 focus-visible:outline-2 focus-visible:outline-brand-400"
        >
          {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
          {copied ? "Copié !" : "Copier le code corrigé"}
        </button>
      </div>

      {view === "diff" ? (
        <>
          <div className="grid grid-cols-2 border-b border-line text-xs font-medium">
            <span className="bg-rose-500/5 px-3 py-1.5 text-rose-300">Code original</span>
            <span className="bg-emerald-500/5 px-3 py-1.5 text-emerald-300">Code corrigé suggéré</span>
          </div>
          <DiffEditor
            height={height}
            original={original}
            modified={corrected}
            language={monacoLanguage(language)}
            theme={THEME_NAME}
            beforeMount={defineTheme}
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
          <p className="border-t border-line px-3 py-2 text-[11px] text-slate-500">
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
