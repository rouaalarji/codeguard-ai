import type { Monaco } from "@monaco-editor/react";

export const THEME_NAME = "codeguard-dark";

/** Theme Monaco aux couleurs de l'application (bleu nuit + violet). */
export function defineTheme(monaco: Monaco): void {
  monaco.editor.defineTheme(THEME_NAME, {
    base: "vs-dark",
    inherit: true,
    rules: [],
    colors: {
      "editor.background": "#0b1020",
      "editor.lineHighlightBackground": "#141b33",
      "editorLineNumber.foreground": "#4b5675",
      "editorLineNumber.activeForeground": "#a78bfa",
      "editorGutter.background": "#0b1020",
      "editor.selectionBackground": "#8b5cf655",
      "editorCursor.foreground": "#a78bfa",
      "scrollbarSlider.background": "#2b365966",
    },
  });
}
