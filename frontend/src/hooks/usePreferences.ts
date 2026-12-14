import { useCallback, useState } from "react";

const USE_AI_KEY = "codeguard_use_ai_default";

function readUseAi(): boolean {
  try {
    return localStorage.getItem(USE_AI_KEY) !== "false"; // par defaut: oui
  } catch {
    return true;
  }
}

/** Preferences d'analyse enregistrees dans le navigateur. */
export function usePreferences() {
  const [useAiByDefault, setState] = useState<boolean>(readUseAi);

  const setUseAiByDefault = useCallback((value: boolean) => {
    setState(value);
    try {
      localStorage.setItem(USE_AI_KEY, String(value));
    } catch {
      /* stockage indisponible */
    }
  }, []);

  return { useAiByDefault, setUseAiByDefault };
}
