import { useCallback, useEffect, useRef, useState } from "react";

/** Copie un texte dans le presse-papiers et indique "copie" pendant un court instant. */
export function useCopy(resetMs = 1800) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const copy = useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setCopied(false), resetMs);
      } catch {
        /* presse-papiers indisponible (contexte non securise...): rien a faire */
      }
    },
    [resetMs],
  );

  return { copied, copy };
}
