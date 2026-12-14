import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

export type ThemeMode = "light" | "dark" | "system";
export type Accent = "teal" | "orange" | "violet" | "blue" | "rose" | "slate";

export const ACCENTS: { value: Accent; label: string; swatch: string }[] = [
  { value: "teal", label: "Sarcelle", swatch: "#0f766e" },
  { value: "orange", label: "Orange", swatch: "#c2410c" },
  { value: "rose", label: "Framboise", swatch: "#be123c" },
  { value: "violet", label: "Violet", swatch: "#6d28d9" },
  { value: "blue", label: "Bleu", swatch: "#1d4ed8" },
  { value: "slate", label: "Ardoise", swatch: "#334155" },
];

export const THEME_MODES: { value: ThemeMode; label: string }[] = [
  { value: "light", label: "Clair" },
  { value: "dark", label: "Sombre" },
  { value: "system", label: "Système" },
];

const THEME_KEY = "codeguard_theme";
const ACCENT_KEY = "codeguard_accent";

function readStored<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return allowed.includes(value as T) ? (value as T) : fallback;
  } catch {
    return fallback;
  }
}

function prefersDark(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-color-scheme: dark)").matches;
}

interface ThemeContextValue {
  mode: ThemeMode;
  resolved: "light" | "dark";
  accent: Accent;
  setMode: (mode: ThemeMode) => void;
  setAccent: (accent: Accent) => void;
}

const DEFAULT_THEME: ThemeContextValue = {
  mode: "light",
  resolved: "light",
  accent: "teal",
  setMode: () => undefined,
  setAccent: () => undefined,
};

const ThemeContext = createContext<ThemeContextValue>(DEFAULT_THEME);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(() =>
    readStored(THEME_KEY, THEME_MODES.map((m) => m.value), "light"),
  );
  const [accent, setAccentState] = useState<Accent>(() =>
    readStored(ACCENT_KEY, ACCENTS.map((a) => a.value), "teal"),
  );
  const [systemDark, setSystemDark] = useState<boolean>(prefersDark);

  // Suit le reglage du systeme quand le mode est "Systeme"
  useEffect(() => {
    const query = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!query) return;
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  const resolved: "light" | "dark" = mode === "dark" || (mode === "system" && systemDark) ? "dark" : "light";

  useEffect(() => {
    document.documentElement.dataset.theme = resolved;
    document.documentElement.dataset.accent = accent;
  }, [resolved, accent]);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      /* stockage indisponible */
    }
  }, []);

  const setAccent = useCallback((next: Accent) => {
    setAccentState(next);
    try {
      localStorage.setItem(ACCENT_KEY, next);
    } catch {
      /* stockage indisponible */
    }
  }, []);

  const value = useMemo(
    () => ({ mode, resolved, accent, setMode, setAccent }),
    [mode, resolved, accent, setMode, setAccent],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
