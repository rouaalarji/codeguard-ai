import type { Language } from "../types";

export const LANGUAGES: { value: Language; label: string; monaco: string }[] = [
  { value: "python", label: "Python", monaco: "python" },
  { value: "javascript", label: "JavaScript", monaco: "javascript" },
  { value: "typescript", label: "TypeScript", monaco: "typescript" },
  { value: "java", label: "Java", monaco: "java" },
];

export const EXTENSION_TO_LANGUAGE: Record<string, Language> = {
  ".py": "python",
  ".js": "javascript",
  ".jsx": "javascript",
  ".ts": "typescript",
  ".tsx": "typescript",
  ".java": "java",
};

export const MAX_CODE_BYTES = 200_000; // meme limite que le backend

export function monacoLanguage(language: string): string {
  return LANGUAGES.find((l) => l.value === language)?.monaco ?? "plaintext";
}

export function languageLabel(language: string): string {
  return LANGUAGES.find((l) => l.value === language)?.label ?? language;
}

export function languageFromFilename(name: string): Language | null {
  const dot = name.lastIndexOf(".");
  if (dot === -1) return null;
  return EXTENSION_TO_LANGUAGE[name.slice(dot).toLowerCase()] ?? null;
}
