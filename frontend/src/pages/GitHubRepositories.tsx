import { GitBranch, GitPullRequest, Globe, Lock, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Alert } from "../components/common/Alert";
import { Button, ButtonLink } from "../components/common/Button";
import { PageHeader } from "../components/common/PageHeader";
import { FullPageSpinner } from "../components/common/Spinner";
import { GitHubGate } from "../components/github/GitHubGate";
import { formatDate } from "../lib/format";
import { needsReconnect } from "../lib/github";
import { TONE_BADGE } from "../lib/tones";
import { listRepositories } from "../services/github";
import { getErrorCode, getErrorMessage } from "../services/api";
import type { Repo } from "../types";

type Visibility = "all" | "private" | "public";

function RepoCard({ repo }: { repo: Repo }) {
  return (
    <article className="flex flex-col rounded-xl border border-line bg-surface p-5 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <Link to={`/github/${repo.owner}/${repo.name}`} className="min-w-0 break-words text-[15px] font-semibold text-fg hover:text-accent-text">
          {repo.full_name}
        </Link>
        <span
          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${
            repo.private ? TONE_BADGE.amber : TONE_BADGE.slate
          }`}
        >
          {repo.private ? <Lock className="size-3" aria-hidden="true" /> : <Globe className="size-3" aria-hidden="true" />}
          {repo.private ? "Privé" : "Public"}
        </span>
      </div>
      <p className="mt-2 line-clamp-2 min-h-10 text-sm text-fg-muted">{repo.description ?? "Aucune description."}</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-subtle">
        {repo.language && (
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-accent" aria-hidden="true" />
            {repo.language}
          </span>
        )}
        {repo.fork && <span>Fork</span>}
        {repo.archived && <span>Archivé</span>}
        {repo.updated_at && <span>Mis à jour le {formatDate(repo.updated_at)}</span>}
      </div>
      <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
        <ButtonLink to={`/github/${repo.owner}/${repo.name}`} size="sm" variant="secondary" icon={<GitBranch className="size-4" />}>
          Analyser des fichiers
        </ButtonLink>
        <ButtonLink to={`/pull-requests?repo=${encodeURIComponent(repo.full_name)}`} size="sm" variant="secondary" icon={<GitPullRequest className="size-4" />}>
          Pull Requests
        </ButtonLink>
      </div>
    </article>
  );
}

function RepoList({ requireReconnect }: { requireReconnect: (message?: string) => void }) {
  const [repos, setRepos] = useState<Repo[] | null>(null);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [visibility, setVisibility] = useState<Visibility>("all");

  function fail(err: unknown) {
    if (needsReconnect(getErrorCode(err))) requireReconnect(getErrorMessage(err));
    else setError(getErrorMessage(err));
  }

  useEffect(() => {
    let cancelled = false;
    listRepositories(1)
      .then((p) => {
        if (cancelled) return;
        setRepos(p.items);
        setHasNext(p.has_next);
      })
      .catch((err) => !cancelled && fail(err));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadMore() {
    setLoadingMore(true);
    try {
      const next = await listRepositories(page + 1);
      setRepos((prev) => [...(prev ?? []), ...next.items]);
      setPage(next.page);
      setHasNext(next.has_next);
    } catch (err) {
      fail(err);
    } finally {
      setLoadingMore(false);
    }
  }

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (repos ?? []).filter(
      (r) =>
        (visibility === "all" || (visibility === "private") === r.private) &&
        (q === "" || r.full_name.toLowerCase().includes(q) || (r.description ?? "").toLowerCase().includes(q)),
    );
  }, [repos, search, visibility]);

  if (error) return <Alert tone="error">{error}</Alert>;
  if (repos === null) return <FullPageSpinner label="Chargement des dépôts…" />;
  if (repos.length === 0) {
    return (
      <Alert tone="info">
        Aucun dépôt accessible avec ce token. Vérifie, dans GitHub, que le token a accès aux dépôts voulus (« Only select repositories »).
      </Alert>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-60 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un dépôt…"
            aria-label="Rechercher un dépôt"
            className="w-full rounded-lg border border-line bg-surface py-2.5 pl-10 pr-3.5 text-sm text-fg shadow-card placeholder:text-fg-subtle focus:border-accent-ring focus:outline-none focus:ring-2 focus:ring-accent-ring/30"
          />
        </div>
        <select
          value={visibility}
          onChange={(e) => setVisibility(e.target.value as Visibility)}
          aria-label="Filtrer par visibilité"
          className="rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm text-fg shadow-card focus:border-accent-ring focus:outline-none focus:ring-2 focus:ring-accent-ring/30"
        >
          <option value="all">Tous les dépôts</option>
          <option value="private">Privés</option>
          <option value="public">Publics</option>
        </select>
        <p className="text-xs text-fg-subtle" aria-live="polite">
          {visible.length} dépôt{visible.length > 1 ? "s" : ""} affiché{visible.length > 1 ? "s" : ""}
        </p>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line-strong bg-surface py-12 text-center text-sm text-fg-muted">
          Aucun dépôt ne correspond à ces filtres.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((r) => (
            <RepoCard key={r.full_name} repo={r} />
          ))}
        </div>
      )}
      {hasNext && (
        <div className="flex justify-center">
          <Button variant="secondary" onClick={loadMore} loading={loadingMore}>
            Charger plus de dépôts
          </Button>
        </div>
      )}
    </div>
  );
}

export default function GitHubRepositories() {
  return (
    <div className="animate-fade-up">
      <PageHeader title="Dépôts GitHub" subtitle="Choisis un dépôt pour analyser ses fichiers ou examiner ses Pull Requests." />
      <GitHubGate>
        {({ status, requireReconnect }) => (
          <>
            <p className="-mt-2 mb-1 text-sm text-fg-muted">
              Connecté en tant que <strong className="font-medium text-fg">@{status.github_username}</strong>
            </p>
            <RepoList requireReconnect={requireReconnect} />
          </>
        )}
      </GitHubGate>
    </div>
  );
}
