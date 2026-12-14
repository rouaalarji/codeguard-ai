import { ExternalLink, KeyRound } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { connectGitHub } from "../../services/github";
import { getErrorMessage } from "../../services/api";
import type { GitHubStatus } from "../../types";
import { Alert } from "../common/Alert";
import { Button } from "../common/Button";
import { TextField } from "../common/TextField";

interface GitHubConnectCardProps {
  onConnected: (status: GitHubStatus) => void;
  title?: string;
  submitLabel?: string;
}

const TOKEN_RE = /^[A-Za-z0-9_]{20,255}$/;
const STEPS = [
  "Dans GitHub : Settings, Developer settings, Personal access tokens, Fine-grained tokens.",
  "Choisis « Only select repositories » et sélectionne les dépôts à analyser.",
  "Dans « Repository permissions », mets Contents et Pull requests sur « Read-only ». Rien d'autre.",
];

export function GitHubConnectCard({ onConnected, title = "Connecte ton compte GitHub", submitLabel = "Connecter" }: GitHubConnectCardProps) {
  const [token, setToken] = useState("");
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const value = token.trim();
    setError(null);
    if (!TOKEN_RE.test(value)) {
      return setFieldError("Colle le token complet (lettres, chiffres et « _ » seulement, 20 caractères minimum).");
    }
    setFieldError(undefined);
    setLoading(true);
    try {
      const status = await connectGitHub(value);
      setToken(""); // le token ne reste pas en memoire dans l'interface
      onConnected(status);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-xl border border-line bg-surface p-6 shadow-card sm:p-8" aria-label={title}>
      <div className="grid gap-8 lg:grid-cols-2">
        <div>
          <span className="mb-4 grid size-10 place-items-center rounded-lg bg-accent-soft text-accent-text ring-1 ring-inset ring-accent-soft-strong">
            <KeyRound className="size-5" aria-hidden="true" />
          </span>
          <h2 className="text-lg font-semibold text-fg">{title}</h2>
          <p className="mt-2 text-sm leading-relaxed text-fg-muted">
            CodeGuard AI lit tes dépôts en <strong className="font-medium text-fg">lecture seule</strong> : il ne modifie rien et ne
            publie rien sur GitHub. Ton token est chiffré avant d'être enregistré et n'est jamais renvoyé à l'interface.
          </p>
          <ol className="mt-5 space-y-3">
            {STEPS.map((step, i) => (
              <li key={step} className="flex gap-3 text-sm text-fg-muted">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-surface-3 text-xs font-semibold text-fg">
                  {i + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
          <a
            href="https://github.com/settings/personal-access-tokens/new"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-accent-text hover:text-accent-hover"
          >
            Créer un token sur GitHub
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
        </div>

        <form onSubmit={onSubmit} noValidate className="space-y-4 self-start">
          {error && <Alert tone="error">{error}</Alert>}
          <TextField
            label="Token GitHub"
            type="password"
            autoComplete="off"
            spellCheck={false}
            placeholder="github_pat_…"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            error={fieldError}
          />
          <Button type="submit" loading={loading} className="w-full">
            {submitLabel}
          </Button>
          <p className="text-xs leading-relaxed text-fg-subtle">
            Choisis une durée de validité courte (30 jours, par exemple). Tu pourras supprimer le token à tout moment depuis GitHub ou
            depuis les Paramètres.
          </p>
        </form>
      </div>
    </section>
  );
}
