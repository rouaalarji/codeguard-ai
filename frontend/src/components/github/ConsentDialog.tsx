import { ShieldQuestion } from "lucide-react";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Button } from "../common/Button";

interface ConsentDialogProps {
  repository: string;
  busy?: boolean;
  /** Faux si le langage n'a pas d'outil statique (l'analyse statique seule est alors impossible) */
  staticOnlyAvailable?: boolean;
  onConsent: () => void;
  onStaticOnly: () => void;
  onCancel: () => void;
}

/** Demande l'accord de l'utilisateur avant d'envoyer le code d'un depot PRIVE a l'IA externe. */
export function ConsentDialog({
  repository,
  busy = false,
  staticOnlyAvailable = true,
  onConsent,
  onStaticOnly,
  onCancel,
}: ConsentDialogProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onCancel();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [busy, onCancel]);

  // Affichee dans <body>: un parent anime (transform) casserait le positionnement "fixed".
  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <button type="button" aria-label="Fermer" className="animate-fade-in absolute inset-0 bg-black/40" onClick={() => !busy && onCancel()} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="consent-title"
        aria-describedby="consent-desc"
        className="animate-fade-up relative w-full max-w-md rounded-xl border border-line bg-surface p-6 shadow-pop"
      >
        <span className="mb-4 grid size-10 place-items-center rounded-lg bg-tone-amber-soft text-tone-amber-text ring-1 ring-inset ring-tone-amber-ring">
          <ShieldQuestion className="size-5" aria-hidden="true" />
        </span>
        <h2 id="consent-title" className="text-lg font-semibold text-fg">
          Envoyer ce code à l'IA ?
        </h2>
        <p id="consent-desc" className="mt-2 text-sm leading-relaxed text-fg-muted">
          Le dépôt <strong className="font-medium text-fg">{repository}</strong> est privé. Pour générer les explications et les
          corrections, son code serait envoyé à un service d'IA externe (Groq).
          {staticOnlyAvailable && " Tu peux aussi lancer une analyse statique seulement : le code reste alors sur ton serveur."}
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <Button onClick={onConsent} loading={busy} autoFocus>
            Autoriser et analyser
          </Button>
          {staticOnlyAvailable && (
            <Button variant="secondary" onClick={onStaticOnly} disabled={busy}>
              Analyse statique seulement
            </Button>
          )}
          <Button variant="ghost" onClick={onCancel} disabled={busy}>
            Annuler
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
