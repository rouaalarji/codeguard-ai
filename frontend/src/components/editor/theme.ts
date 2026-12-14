import type { Monaco } from "@monaco-editor/react";

export const THEME_LIGHT = "codeguard-light";
export const THEME_DARK = "codeguard-dark";

export function monacoTheme(resolved: "light" | "dark"): string {
  return resolved === "dark" ? THEME_DARK : THEME_LIGHT;
}

/** Deux themes Monaco assortis a l'application (neutres chauds, sans bleu). */
export function defineThemes(monaco: Monaco): void {
  monaco.editor.defineTheme(THEME_LIGHT, {
    base: "vs",
    inherit: true,
    rules: [],
    colors: {
      "editor.background": "#fbfaf7",
      "editor.foreground": "#1c1b19",
      "editor.lineHighlightBackground": "#f3f2ed",
      "editorLineNumber.foreground": "#a8a498",
      "editorLineNumber.activeForeground": "#57544c",
      "editorGutter.background": "#fbfaf7",
      "editor.selectionBackground": "#cdc9bd88",
      "editorCursor.foreground": "#1c1b19",
      "editorWidget.background": "#ffffff",
      "scrollbarSlider.background": "#cdc9bd66",
    },
  });
  monaco.editor.defineTheme(THEME_DARK, {
    base: "vs-dark",
    inherit: true,
    rules: [],
    colors: {
      "editor.background": "#151615",
      "editor.foreground": "#ecebe6",
      "editor.lineHighlightBackground": "#1f2120",
      "editorLineNumber.foreground": "#5d5f5b",
      "editorLineNumber.activeForeground": "#b4b2aa",
      "editorGutter.background": "#151615",
      "editor.selectionBackground": "#43464388",
      "editorCursor.foreground": "#ecebe6",
      "editorWidget.background": "#1a1b1a",
      "scrollbarSlider.background": "#43464366",
    },
  });
}
