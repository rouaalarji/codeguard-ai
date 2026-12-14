import { Check, LogOut, Monitor, Moon, Sun } from "lucide-react";
import { useState } from "react";
import type { ReactNode } from "react";
import { Alert } from "../components/common/Alert";
import { Button } from "../components/common/Button";
import { PageHeader } from "../components/common/PageHeader";
import { FullPageSpinner } from "../components/common/Spinner";
import { Switch } from "../components/common/Switch";
import { GitHubConnectCard } from "../components/github/GitHubConnectCard";
import { useAuth } from "../hooks/useAuth";
import { useGitHubStatus } from "../hooks/useGitHubStatus";
import { usePreferences } from "../hooks/usePreferences";
import { ACCENTS, THEME_MODES, useTheme } from "../hooks/useTheme";
import type { ThemeMode } from "../hooks/useTheme";
import { formatDay } from "../lib/format";
import { disconnectGitHub } from "../services/github";
import { getErrorMessage } from "../services/api";

function Section({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="grid gap-5 border-b border-line py-8 first:pt-0 last:border-b-0 md:grid-cols-[15rem_minmax(0,1fr)] md:gap-10" aria-label={title}>
      <div>
        <h2 className="text-[15px] font-semibold text-fg">{title}</h2>
        <p className="mt-1 text-sm leading-relaxed text-fg-muted">{description}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

/** Mini apercu d'un theme (carte, lignes de texte). */
function ThemePreview({ mode }: { mode: ThemeMode }) {
  const pane = (dark: boolean) => (
    <span className={`flex h-full flex-1 flex-col gap-1.5 p-2.5 ${dark ? "bg-[#151615]" : "bg-[#f7f6f2]"}`}>
      <span className={`h-1.5 w-8 rounded-full ${dark ? "bg-[#ecebe6]" : "bg-[#1c1b19]"}`} />
      <span className={`h-1.5 w-12 rounded-full ${dark ? "bg-[#434643]" : "bg-[#cdc9bd]"}`} />
      <span className="mt-auto h-3 w-full rounded bg-accent" />
    </span>
  );
  return (
    <span aria-hidden="true" className="flex h-16 w-full overflow-hidden rounded-md ring-1 ring-line">
      {mode === "light" && pane(false)}
      {mode === "dark" && pane(true)}
      {mode === "system" && (
        <>
          {pane(false)}
          {pane(true)}
        </>
      )}
    </span>
  );
}

const MODE_ICON = { light: Sun, dark: Moon, system: Monitor } as const;

export default function Settings() {
  const { user, logout } = useAuth();
  const { mode, setMode, accent, setAccent } = useTheme();
  const { useAiByDefault, setUseAiByDefault } = usePreferences();
  const { status, setStatus, error: statusError, loading } = useGitHubStatus();
  const [replacing, setReplacing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ghError, setGhError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  async function disconnect() {
    setBusy(true);
    setGhError(null);
    try {
      await disconnectGitHub();
      setStatus({ connected: false, github_username: null, connected_at: null, warnings: [] });
      setConfirming(false);
      setReplacing(false);
      setWarnings([]);
    } catch (err) {
      setGhError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="animate-fade-up">
      <PageHeader title="Paramètres" subtitle="Ton profil, l'apparence de l'application, GitHub et tes préférences d'analyse." />

      <div className="max-w-4xl">
        <Section title="Profil" description="Les informations de ton compte CodeGuard AI.">
          <div className="flex items-center gap-4 rounded-xl border border-line bg-surface p-5 shadow-card">
            <div aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-full bg-accent-soft-strong text-xl font-semibold text-accent-text">
              {user?.username.slice(0, 1).toUpperCase()}
            </div>
            <dl className="min-w-0 space-y-0.5">
              <dt className="sr-only">Nom d'utilisateur</dt>
              <dd className="truncate text-base font-semibold text-fg">{user?.username}</dd>
              <dt className="sr-only">Email</dt>
              <dd className="truncate text-sm text-fg-muted">{user?.email}</dd>
              {user && (
                <>
                  <dt className="sr-only">Membre depuis</dt>
                  <dd className="text-xs text-fg-subtle">Membre depuis le {formatDay(user.created_at)}</dd>
                </>
              )}
            </dl>
          </div>
        </Section>

        <Section title="Apparence" description="Choisis le thème et la couleur de l'application. Ce choix est enregistré sur cet appareil.">
          <div className="space-y-6">
            <div>
              <p id="theme-label" className="mb-3 text-sm font-medium text-fg">Thème</p>
              <div role="radiogroup" aria-labelledby="theme-label" className="grid gap-3 sm:grid-cols-3">
                {THEME_MODES.map((m) => {
                  const Icon = MODE_ICON[m.value];
                  const selected = mode === m.value;
                  return (
                    <button
                      key={m.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setMode(m.value)}
                      className={`rounded-xl border p-3 text-left transition-colors ${
                        selected ? "border-accent-ring bg-accent-soft" : "border-line bg-surface hover:bg-surface-2"
                      }`}
                    >
                      <ThemePreview mode={m.value} />
                      <span className="mt-3 flex items-center justify-between text-sm font-medium text-fg">
                        <span className="inline-flex items-center gap-2">
                          <Icon className="size-4 text-fg-subtle" aria-hidden="true" />
                          {m.label}
                        </span>
                        {selected && <Check className="size-4 text-accent-text" aria-hidden="true" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p id="accent-label" className="mb-3 text-sm font-medium text-fg">Couleur d'accent</p>
              <div role="radiogroup" aria-labelledby="accent-label" className="flex flex-wrap gap-3">
                {ACCENTS.map((a) => {
                  const selected = accent === a.value;
                  return (
                    <button
                      key={a.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      aria-label={a.label}
                      title={a.label}
                      onClick={() => setAccent(a.value)}
                      className={`grid size-10 place-items-center rounded-full text-white ring-offset-2 ring-offset-canvas transition-shadow ${
                        selected ? "ring-2 ring-fg" : "hover:ring-2 hover:ring-line-strong"
                      }`}
                      style={{ backgroundColor: a.swatch }}
                    >
                      {selected && <Check className="size-4" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </Section>

        <Section title="GitHub" description="Connexion en lecture seule pour analyser tes dépôts et tes Pull Requests.">
          {loading ? (
            <FullPageSpinner label="Vérification de la connexion…" />
          ) : statusError ? (
            <Alert tone="error">{statusError}</Alert>
          ) : (
            <div className="space-y-4">
              {warnings.map((w) => (
                <Alert key={w} tone="warning">{w}</Alert>
              ))}
              {ghError && <Alert tone="error">{ghError}</Alert>}
              {status?.connected ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-surface p-5 shadow-card">
                    <div>
                      <p className="text-sm font-medium text-fg">
                        Connecté en tant que <span className="font-semibold">@{status.github_username}</span>
                      </p>
                      {status.connected_at && <p className="mt-0.5 text-xs text-fg-subtle">Depuis le {formatDay(status.connected_at)}. Token stocké chiffré.</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button size="sm" variant="secondary" onClick={() => setReplacing((v) => !v)}>
                        {replacing ? "Annuler" : "Remplacer le token"}
                      </Button>
                      {confirming ? (
                        <div role="group" aria-label="Confirmer la déconnexion" className="flex items-center gap-2">
                          <span className="text-sm text-fg-muted">Déconnecter GitHub ?</span>
                          <Button size="sm" variant="danger" onClick={disconnect} loading={busy}>
                            Oui
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setConfirming(false)} disabled={busy}>
                            Non
                          </Button>
                        </div>
                      ) : (
                        <Button size="sm" variant="danger" onClick={() => setConfirming(true)}>
                          Déconnecter
                        </Button>
                      )}
                    </div>
                  </div>
                  {replacing && (
                    <GitHubConnectCard
                      title="Remplacer le token"
                      submitLabel="Enregistrer le nouveau token"
                      onConnected={(s) => {
                        setStatus(s);
                        setWarnings(s.warnings);
                        setReplacing(false);
                      }}
                    />
                  )}
                </>
              ) : (
                <GitHubConnectCard
                  onConnected={(s) => {
                    setStatus(s);
                    setWarnings(s.warnings);
                  }}
                />
              )}
            </div>
          )}
        </Section>

        <Section title="Analyse" description="Préférences appliquées aux nouvelles analyses, aux fichiers GitHub et aux revues de Pull Request.">
          <div className="flex items-start justify-between gap-6 rounded-xl border border-line bg-surface p-5 shadow-card">
            <div className="min-w-0">
              <p id="pref-ai-label" className="text-sm font-medium text-fg">Utiliser l'IA par défaut</p>
              <p id="pref-ai-desc" className="mt-1 text-sm leading-relaxed text-fg-muted">
                Quand c'est activé, le code est envoyé à un service d'IA externe pour générer explications et corrections. Tu peux le
                changer à chaque analyse. Pour un dépôt privé, ton accord est toujours demandé.
              </p>
            </div>
            <Switch checked={useAiByDefault} onChange={setUseAiByDefault} labelledBy="pref-ai-label" describedBy="pref-ai-desc" />
          </div>
        </Section>

        <Section title="Session" description="Termine ta session sur cet appareil.">
          <Button variant="secondary" onClick={logout} icon={<LogOut className="size-4" />}>
            Se déconnecter
          </Button>
        </Section>
      </div>
    </div>
  );
}
