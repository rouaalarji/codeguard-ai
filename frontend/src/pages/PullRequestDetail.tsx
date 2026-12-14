import { ArrowLeft, ArrowRight, ChevronDown, ExternalLink, Play } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Alert } from "../components/common/Alert";
import { Button } from "../components/common/Button";
import { FullPageSpinner } from "../components/common/Spinner";
import { Switch } from "../components/common/Switch";
import { ConsentDialog } from "../components/github/ConsentDialog";
import { DiffView } from "../components/github/DiffView";
import { GitHubGate } from "../components/github/GitHubGate";
import { usePreferences } from "../hooks/usePreferences";
import { formatDate } from "../lib/format";
import { FILE_STATUS, needsReconnect, prState } from "../lib/github";
import { TONE_BADGE } from "../lib/tones";
import { getPullRequestFiles, reviewPullRequest } from "../services/github";
import { getErrorCode, getErrorMessage } from "../services/api";
import type { PullRequestFilesResponse } from "../types";

function DetailView({ owner, repo, number, requireReconnect }: { owner: string; repo: string; number: string; requireReconnect: (m?: string) => void }) {
  const navigate = useNavigate();
  const { useAiByDefault } = usePreferences();
  const [data, setData] = useState<PullRequestFilesResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [withPatch, setWithPatch] = useState(false);
  const [loadingPatch, setLoadingPatch] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [useAi, setUseAi] = useState(useAiByDefault);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [askConsent, setAskConsent] = useState(false);

  function fail(err: unknown, setter: (m: string) => void) {
    if (needsReconnect(getErrorCode(err))) requireReconnect(getErrorMessage(err));
    else setter(getErrorMessage(err));
  }

  useEffect(() => {
    let cancelled = false;
    getPullRequestFiles(owner, repo, number, false)
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && fail(err, setError));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner, repo, number]);

  async function showDiffs() {
    setLoadingPatch(true);
    try {
      setData(await getPullRequestFiles(owner, repo, number, true));
      setWithPatch(true);
    } catch (err) {
      fail(err, setRunError);
    } finally {
      setLoadingPatch(false);
    }
  }

  async function run(options: { useAi: boolean; consent?: boolean }) {
    setRunning(true);
    setRunError(null);
    try {
      const review = await reviewPullRequest(owner, repo, number, { useAi: options.useAi, consentExternalAi: options.consent });
      navigate(`/reviews/${review.id}`);
    } catch (err) {
      if (getErrorCode(err) === "consent_required") setAskConsent(true);
      else fail(err, setRunError);
      setRunning(false);
    }
  }

  function toggle(name: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!data) return <FullPageSpinner label="Chargement de la Pull Request…" />;

  const pr = data.pull_request;
  const state = prState(pr);
  const analyzable = data.files.filter((f) => f.analyzable).length;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <header className="lg:col-span-2 border-b border-line pb-5">
        <p className="text-sm text-fg-subtle">{owner}/{repo}</p>
        <h1 className="mt-1 text-[26px] font-semibold leading-tight tracking-tight text-fg">{pr.title}</h1>
      </header>
      <div className="min-w-0 space-y-5">
        <section className="rounded-xl border border-line bg-surface p-5 shadow-card">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${TONE_BADGE[state.tone]}`}>{state.label}</span>
            <span className="text-sm text-fg-subtle">#{pr.number}</span>
          </div>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg-muted">
            {pr.author && <span>par {pr.author}</span>}
            {pr.head_ref && (
              <span className="inline-flex items-center gap-1.5 font-mono text-xs">
                {pr.head_ref}
                <ArrowRight className="size-3" aria-hidden="true" />
                {pr.base_ref}
              </span>
            )}
            {pr.updated_at && <span>mise à jour le {formatDate(pr.updated_at)}</span>}
            <a href={pr.html_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-accent-text hover:text-accent-hover">
              Voir sur GitHub <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
          </p>
          <dl className="mt-4 grid grid-cols-3 gap-4 border-t border-line pt-4">
            <div>
              <dt className="text-xs text-fg-subtle">Fichiers modifiés</dt>
              <dd className="text-xl font-semibold tabular-nums text-fg">{data.changed_files}</dd>
            </div>
            <div>
              <dt className="text-xs text-fg-subtle">Lignes ajoutées</dt>
              <dd className="text-xl font-semibold tabular-nums text-tone-green-text">+{data.additions}</dd>
            </div>
            <div>
              <dt className="text-xs text-fg-subtle">Lignes supprimées</dt>
              <dd className="text-xl font-semibold tabular-nums text-tone-red-text">−{data.deletions}</dd>
            </div>
          </dl>
        </section>

        <section aria-label="Fichiers modifiés">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-fg">
              Fichiers modifiés <span className="font-normal text-fg-subtle">({analyzable} analysable{analyzable > 1 ? "s" : ""})</span>
            </h2>
            {!withPatch && (
              <Button size="sm" variant="secondary" onClick={showDiffs} loading={loadingPatch}>
                Afficher les différences
              </Button>
            )}
          </div>
          {data.truncated && <Alert tone="warning">La Pull Request contient plus de fichiers que ce qui est affiché.</Alert>}
          <ul className="mt-3 divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface shadow-card">
            {data.files.map((f) => {
              const st = FILE_STATUS[f.status] ?? { label: f.status, tone: "slate" as const };
              const open = expanded.has(f.filename);
              return (
                <li key={f.filename} className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${TONE_BADGE[st.tone]}`}>{st.label}</span>
                    <span className="min-w-0 flex-1 truncate font-mono text-[13px] text-fg">
                      {f.filename}
                      {f.previous_filename && <span className="text-fg-subtle"> (ancien nom : {f.previous_filename})</span>}
                    </span>
                    <span className="text-xs tabular-nums text-tone-green-text">+{f.additions}</span>
                    <span className="text-xs tabular-nums text-tone-red-text">−{f.deletions}</span>
                    <span className={`text-xs ${f.analyzable ? "text-accent-text" : "text-fg-subtle"}`}>{f.analyzable ? "Sera analysé" : "Ignoré"}</span>
                    {withPatch && f.patch && (
                      <button
                        type="button"
                        onClick={() => toggle(f.filename)}
                        aria-expanded={open}
                        aria-label={`Différences de ${f.filename}`}
                        className="rounded-md p-1 text-fg-subtle transition-colors hover:bg-surface-2 hover:text-fg"
                      >
                        <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  {open && f.patch && (
                    <div className="mt-3">
                      <DiffView patch={f.patch} />
                    </div>
                  )}
                  {withPatch && f.patch_too_large && <p className="mt-2 text-xs text-fg-subtle">Différences trop volumineuses pour être affichées.</p>}
                  {withPatch && !f.patch && !f.patch_too_large && <p className="mt-2 text-xs text-fg-subtle">Aucune différence textuelle disponible.</p>}
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-8 lg:self-start">
        <section className="space-y-4 rounded-xl border border-line bg-surface p-5 shadow-card" aria-label="Lancer la revue">
          <div>
            <h2 className="text-sm font-semibold text-fg">Revue de la Pull Request</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">
              Les fichiers de code modifiés sont analysés, et chaque problème est classé selon qu'il porte sur une ligne ajoutée par la Pull
              Request ou non. Rien n'est écrit sur GitHub.
            </p>
          </div>
          <div className="flex items-start justify-between gap-4 rounded-lg bg-surface-2 p-3.5">
            <div className="min-w-0">
              <p id="pr-ai-label" className="text-sm font-medium text-fg">Utiliser l'IA</p>
              <p id="pr-ai-desc" className="mt-1 text-xs leading-relaxed text-fg-muted">
                {useAi ? "Le code est envoyé à un service IA externe (Groq) pour les explications." : "Analyse statique seulement : le code reste sur ton serveur."}
              </p>
            </div>
            <Switch checked={useAi} onChange={setUseAi} labelledBy="pr-ai-label" describedBy="pr-ai-desc" />
          </div>
          {runError && <Alert tone="error">{runError}</Alert>}
          <Button onClick={() => run({ useAi })} loading={running} disabled={analyzable === 0} icon={<Play className="size-4" />} className="w-full">
            {running ? "Revue en cours…" : "Lancer la revue"}
          </Button>
          {analyzable === 0 && <p className="text-xs text-fg-subtle">Aucun fichier de code analysable dans cette Pull Request.</p>}
          {running && (
            <p role="status" className="text-center text-xs text-fg-subtle">
              Cela peut prendre quelques minutes avec l'IA. Ne ferme pas cette page.
            </p>
          )}
        </section>
      </aside>

      {askConsent && (
        <ConsentDialog
          repository={`${owner}/${repo}`}
          busy={running}
          onConsent={() => run({ useAi: true, consent: true }).then(() => setAskConsent(false))}
          onStaticOnly={() => run({ useAi: false }).then(() => setAskConsent(false))}
          onCancel={() => setAskConsent(false)}
        />
      )}
    </div>
  );
}

export default function PullRequestDetail() {
  const { owner = "", repo = "", number = "" } = useParams();
  return (
    <div className="animate-fade-up">
      <Link to={`/pull-requests?repo=${encodeURIComponent(`${owner}/${repo}`)}`} className="mb-4 inline-flex items-center gap-2 text-sm text-fg-muted transition-colors hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden="true" /> Pull Requests
      </Link>
      <GitHubGate>{({ requireReconnect }) => <DetailView owner={owner} repo={repo} number={number} requireReconnect={requireReconnect} />}</GitHubGate>
    </div>
  );
}
