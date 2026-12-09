import Editor from "@monaco-editor/react";
import { FullPageSpinner } from "../common/Spinner";
import { monacoLanguage } from "../../lib/languages";
import { defineTheme, THEME_NAME } from "./theme";

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  language: string;
  height?: string;
}

/** Editeur de code modifiable (Monaco). Le code n'est jamais execute: il est seulement envoye au serveur. */
export function CodeEditor({ value, onChange, language, height = "460px" }: CodeEditorProps) {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-[#0b1020]">
      <Editor
        height={height}
        language={monacoLanguage(language)}
        value={value}
        theme={THEME_NAME}
        beforeMount={defineTheme}
        onChange={(v) => onChange(v ?? "")}
        loading={<FullPageSpinner label="Chargement de l'éditeur…" />}
        options={{
          fontSize: 14,
          fontFamily: "ui-monospace, 'Cascadia Code', Menlo, Consolas, monospace",
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          padding: { top: 14, bottom: 14 },
          automaticLayout: true,
          tabSize: 4,
          renderLineHighlight: "line",
          smoothScrolling: true,
          ariaLabel: "Éditeur de code source",
        }}
      />
    </div>
  );
}
