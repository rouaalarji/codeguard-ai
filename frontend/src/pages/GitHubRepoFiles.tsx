import { ArrowLeft, FileCode2, GitPullRequest, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Alert } from "../components/common/Alert";
import { Button, ButtonLink } from "../components/common/Button";
import { FullPageSpinner } from "../components/common/Spinner";
import { ConsentDialog } from "../components/github/ConsentDialog";
import { GitHubGate } from "../components/github/GitHubGate";
import { usePreferences } from "../hooks/usePreferences";
import { formatBytes } from "../lib/format";
import { needsReconnect } from "../lib/github";
import { languageLabel } from "../lib/languages";
import { analyzeRepositoryFile, listRepositoryFiles } from "../services/github";
import { getErrorCode, getErrorMessage } from "../services/api";
import type { RepoFile, RepoFilesResponse } from "../types";

interface Pending {
  file: RepoFile;
}

function FilesView({ owner, repo, requireReconnect }: { owner: string; repo: string; requireReconnect: (m?: string) => void }) {
  const navigate = useNavigate();
  const { useAiByDefault } = usePreferences();
  const [data, setData] = useState<RepoFilesResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [busyPath, setBusyPath] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);

  function fail(err: unknown, setter: (m: string) => void) {
    if (needsReconnect(getErrorCode(err))) requireReconnect(getErrorMessage(err));
    else setter(getErrorMessage(err));
  }

  useEffect(() => {
    let cancelled = false;
    listRepositoryFiles(owner, repo)
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && fail(err, setError));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner, repo]);

  async function analyze(file: RepoFile, options: { useAi: boolean; consent?: boolean }) {
    setBusyPath(file.path);
    setActionError(null);
    try {
      const result = await analyzeRepositoryFile(owner, repo, {
        path: file.path,
        useAi: options.useAi,
        consentExternalAi: options.consent,
      });
      navigate(`/analysis/${result.id}`);
    } catch (err) {
      if (getErrorCode(err) === "consent_required") setPending({ file });
      else fail(err, setActionError);
      setBusyPath(null);
    }
  }

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.files ?? []).filter((f) => q === "" || f.path.toLowerCase().includes(q));
  }, [data, search]);

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!data) return <FullPageSpinner label="Lecture des fichiers du dépôt…" />;

  return (
    <div className="space-y-5">
      {data.truncated && (
        <Alert tone="warning">La liste est incomplète : le dépôt contient plus de fichiers que ce qui peut être affiché. Utilise la recherche.</Alert>
      )}
      {actionError && <Alert tone="error">{actionError}</Alert>}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-60 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un fichier…"
            aria-label="Rechercher un fichier"
            className="w-full rounded-lg border border-line bg-surface py-2.5 pl-10 pr-3.5 text-sm text-fg shadow-card placeholder:text-fg-subtle focus:border-accent-ring focus:outline-none focus:ring-2 focus:ring-accent-ring/30"
          />
        </div>
        <p className="text-xs text-fg-subtle" aria-live="polite">
          {visible.length} fichier{visible.length > 1 ? "s" : ""} sur {data.files.length}
        </p>
      </div>

      {data.files.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line-strong bg-surface py-14 text-center text-sm text-fg-muted">
          Aucun fichier Python, JavaScript, TypeScript ou Java à analyser dans ce dépôt.
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line-strong bg-surface py-12 text-center text-sm text-fg-muted">
          Aucun fichier ne correspond à la recherche.
        </div>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface shadow-card">
          {visible.map((f) => {
            const slash = f.path.lastIndexOf("/");
            return (
              <li key={f.path} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2">
                <FileCode2 className="size-4 shrink-0 text-fg-subtle" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-mono text-[13px]">
                    <span className="text-fg-subtle">{slash === -1 ? "" : f.path.slice(0, slash + 1)}</span>
                    <span className="font-medium text-fg">{f.path.slice(slash + 1)}</span>
                  </p>
                </div>
                <span className="hidden text-xs text-fg-subtle sm:inline">{languageLabel(f.language)}</span>
                <span className="hidden w-16 text-right text-xs tabular-nums text-fg-subtle sm:inline">{formatBytes(f.size)}</span>
                <Button
                  size="sm"
                  variant="secondary"
                  loading={busyPath === f.path}
                  disabled={busyPath !== null}
                  onClick={() => analyze(f, { useAi: useAiByDefault })}
                  aria-label={`Analyser ${f.path}`}
                >
                  Analyser
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      {pending && (
        <ConsentDialog
          repository={`${owner}/${repo}`}
          busy={busyPath !== null}
          staticOnlyAvailable={pending.file.language === "python"}
          onConsent={() => analyze(pending.file, { useAi: true, consent: true }).then(() => setPending(null))}
          onStaticOnly={() => analyze(pending.file, { useAi: false }).then(() => setPending(null))}
          onCancel={() => setPending(null)}
        />
      )}
    </div>
  );
}

export default function GitHubRepoFiles() {
  const { owner = "", repo = "" } = useParams();
  return (
    <div className="animate-fade-up">
      <Link to="/github" className="mb-4 inline-flex items-center gap-2 text-sm text-fg-muted transition-colors hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden="true" /> Dépôts GitHub
      </Link>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div className="min-w-0">
          <h1 className="truncate text-[26px] font-semibold leading-tight tracking-tight text-fg">{owner}/{repo}</h1>
          <p className="mt-1.5 text-sm text-fg-muted">Choisis un fichier à analyser. Il est lu en lecture seule, sans rien modifier sur GitHub.</p>
        </div>
        <ButtonLink to={`/pull-requests?repo=${encodeURIComponent(`${owner}/${repo}`)}`} variant="secondary" icon={<GitPullRequest className="size-4" />}>
          Pull Requests
        </ButtonLink>
      </div>
      <GitHubGate>{({ requireReconnect }) => <FilesView owner={owner} repo={repo} requireReconnect={requireReconnect} />}</GitHubGate>
    </div>
  );
}
