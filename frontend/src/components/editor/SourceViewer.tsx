import Editor from "@monaco-editor/react";
import "./monaco-setup";
import type { OnMount } from "@monaco-editor/react";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from "react";
import { FullPageSpinner } from "../common/Spinner";
import { monacoLanguage } from "../../lib/languages";
import { SEVERITIES } from "../../lib/severity";
import type { Finding, Severity } from "../../types";
import { useTheme } from "../../hooks/useTheme";
import { defineThemes, monacoTheme } from "./theme";

export interface SourceViewerHandle {
  /** Fait defiler jusqu'a la ligne et la fait clignoter. */
  revealLine: (line: number) => void;
}

interface SourceViewerProps {
  code: string;
  language: string;
  findings: Finding[];
  height?: string;
}

type Editor = Parameters<OnMount>[0];

/** Pour chaque ligne, on garde la gravite la plus haute. */
function worstSeverityByLine(findings: Finding[]): Map<number, { severity: Severity; titles: string[] }> {
  const rank = (s: Severity) => SEVERITIES.indexOf(s); // 0 = Critical (le plus grave)
  const lines = new Map<number, { severity: Severity; titles: string[] }>();
  for (const f of findings) {
    if (f.line_number === null) continue;
    const current = lines.get(f.line_number);
    if (!current) {
      lines.set(f.line_number, { severity: f.severity, titles: [f.title] });
    } else {
      current.titles.push(f.title);
      if (rank(f.severity) < rank(current.severity)) current.severity = f.severity;
    }
  }
  return lines;
}

export const SourceViewer = forwardRef<SourceViewerHandle, SourceViewerProps>(function SourceViewer(
  { code, language, findings, height = "100%" },
  ref,
) {
  const { resolved } = useTheme();
  const editorRef = useRef<Editor | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const applyDecorations = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;
    const decorations = [...worstSeverityByLine(findings)].map(([line, info]) => {
      const sev = info.severity.toLowerCase();
      return {
        range: { startLineNumber: line, startColumn: 1, endLineNumber: line, endColumn: 1 },
        options: {
          isWholeLine: true,
          className: `cg-line-${sev}`,
          glyphMarginClassName: `cg-glyph-${sev}`,
          glyphMarginHoverMessage: { value: info.titles.join("\n\n") },
        },
      };
    });
    editor.createDecorationsCollection(decorations);
  }, [findings]);

  useEffect(applyDecorations, [applyDecorations]);
  useEffect(
    () => () => {
      if (flashTimer.current) clearTimeout(flashTimer.current);
    },
    [],
  );

  useImperativeHandle(ref, () => ({
    revealLine(line: number) {
      const editor = editorRef.current;
      if (!editor) return;
      editor.revealLineInCenter(line);
      editor.setPosition({ lineNumber: line, column: 1 });
      const flash = editor.createDecorationsCollection([
        {
          range: { startLineNumber: line, startColumn: 1, endLineNumber: line, endColumn: 1 },
          options: { isWholeLine: true, className: "cg-line-flash" },
        },
      ]);
      if (flashTimer.current) clearTimeout(flashTimer.current);
      flashTimer.current = setTimeout(() => flash.clear(), 1200);
    },
  }));

  return (
    <div className="h-full overflow-hidden rounded-xl border border-line bg-code shadow-card">
      <Editor
        height={height}
        language={monacoLanguage(language)}
        value={code}
        theme={monacoTheme(resolved)}
        beforeMount={defineThemes}
        onMount={(editor) => {
          editorRef.current = editor;
          applyDecorations();
        }}
        loading={<FullPageSpinner label="Chargement de l'éditeur…" />}
        options={{
          readOnly: true,
          domReadOnly: true,
          glyphMargin: true,
          fontSize: 13,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          padding: { top: 12, bottom: 12 },
          automaticLayout: true,
          renderLineHighlight: "none",
          ariaLabel: "Code source analysé (lecture seule)",
        }}
      />
    </div>
  );
});
