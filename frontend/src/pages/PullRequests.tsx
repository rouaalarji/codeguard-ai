import { ArrowRight, GitPullRequest } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Alert } from "../components/common/Alert";
import { Button, ButtonLink } from "../components/common/Button";
import { PageHeader } from "../components/common/PageHeader";
import { FullPageSpinner } from "../components/common/Spinner";
import { GitHubGate } from "../components/github/GitHubGate";
import { formatDate } from "../lib/format";
import { needsReconnect, prState } from "../lib/github";
import { TONE_BADGE } from "../lib/tones";
import { listPullRequests, listRepositories, listReviews } from "../services/github";
import { getErrorCode, getErrorMessage } from "../services/api";
import type { PullRequest, Repo, ReviewSummary } from "../types";

type StateFilter = "open" | "closed" | "all";
const STATE_TABS: { value: StateFilter; label: string }[] = [
  { value: "open", label: "Ouvertes" },
  { value: "closed", label: "Fermées" },
  { value: "all", label: "Toutes" },
];

function PullRequestRow({ pr, owner, repo }: { pr: PullRequest; owner: string; repo: string }) {
  const state = prState(pr);
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 transition-colors hover:bg-surface-2">
      <GitPullRequest className="size-5 shrink-0 text-fg-subtle" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link to={`/pull-requests/${owner}/${repo}/${pr.number}`} className="font-medium text-fg hover:text-accent-text">
            {pr.title}
          </Link>
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${TONE_BADGE[state.tone]}`}>{state.label}</span>
        </div>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-fg-subtle">
          <span>#{pr.number}</span>
          {pr.author && <span>par {pr.author}</span>}
          {pr.head_ref && (
            <span className="inline-flex items-center gap-1 font-mono">
              {pr.head_ref}
              <ArrowRight className="size-3" aria-hidden="true" />
              {pr.base_ref}
            </span>
          )}
          {pr.updated_at && <span>mise à jour le {formatDate(pr.updated_at)}</span>}
        </p>
      </div>
      <ButtonLink to={`/pull-requests/${owner}/${repo}/${pr.number}`} size="sm" variant="secondary" aria-label={`Examiner la Pull Request ${pr.number}`}>
        Examiner
      </ButtonLink>
    </li>
  );
}

function RecentReviews() {
  const [reviews, setReviews] = useState<ReviewSummary[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    listReviews(5)
      .then((r) => !cancelled && setReviews(r))
      .catch(() => !cancelled && setReviews([]));
    return () => {
      cancelled = true;
    };
  }, []);
  if (!reviews || reviews.length === 0) return null;
  return (
    <section aria-label="Revues récentes">
      <h2 className="mb-3 text-sm font-semibold text-fg">Revues récentes</h2>
      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface shadow-card">
        {reviews.map((r) => (
          <li key={r.id}>
            <Link to={`/reviews/${r.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5 transition-colors hover:bg-surface-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-fg">{r.title}</p>
                <p className="text-xs text-fg-subtle">
                  {r.repository} #{r.pr_number} · {formatDate(r.created_at)}
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
                  r.issues_in_diff > 0 ? TONE_BADGE.orange : TONE_BADGE.green
                }`}
              >
                {r.issues_in_diff} sur les lignes ajoutées
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PullRequestsView({ requireReconnect }: { requireReconnect: (m?: string) => void }) {
  const [params, setParams] = useSearchParams();
  const [repos, setRepos] = useState<Repo[] | null>(null);
  const [state, setState] = useState<StateFilter>("open");
  const [prs, setPrs] = useState<PullRequest[] | null>(null);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function fail(err: unknown) {
    if (needsReconnect(getErrorCode(err))) requireReconnect(getErrorMessage(err));
    else setError(getErrorMessage(err));
  }

  useEffect(() => {
    let cancelled = false;
    listRepositories(1, 100)
      .then((p) => !cancelled && setRepos(p.items))
      .catch((err) => !cancelled && fail(err));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selected = params.get("repo") ?? repos?.[0]?.full_name ?? null;
  const [owner, repo] = selected ? selected.split("/") : ["", ""];

  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    setPrs(null);
    setError(null);
    listPullRequests(owner, repo, state, 1)
      .then((p) => {
        if (cancelled) return;
        setPrs(p.items);
        setPage(1);
        setHasNext(p.has_next);
      })
      .catch((err) => !cancelled && fail(err));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, state]);

  async function loadMore() {
    setLoadingMore(true);
    try {
      const next = await listPullRequests(owner, repo, state, page + 1);
      setPrs((prev) => [...(prev ?? []), ...next.items]);
      setPage(next.page);
      setHasNext(next.has_next);
    } catch (err) {
      fail(err);
    } finally {
      setLoadingMore(false);
    }
  }

  if (repos === null && !error) return <FullPageSpinner label="Chargement des dépôts…" />;
  if (repos && repos.length === 0) return <Alert tone="info">Aucun dépôt accessible avec ce token.</Alert>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <label className="sr-only" htmlFor="repo-select">
          Dépôt
        </label>
        <select
          id="repo-select"
          value={selected ?? ""}
          onChange={(e) => setParams({ repo: e.target.value })}
          className="min-w-64 rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm font-medium text-fg shadow-card focus:border-accent-ring focus:outline-none focus:ring-2 focus:ring-accent-ring/30"
        >
          {(repos ?? []).map((r) => (
            <option key={r.full_name} value={r.full_name}>
              {r.full_name}
            </option>
          ))}
        </select>
        <div role="group" aria-label="État des Pull Requests" className="inline-flex rounded-lg bg-surface-3 p-0.5">
          {STATE_TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              aria-pressed={state === t.value}
              onClick={() => setState(t.value)}
              className={`rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors ${
                state === t.value ? "bg-surface text-fg shadow-card" : "text-fg-muted hover:text-fg"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <Alert tone="error">{error}</Alert>
      ) : prs === null ? (
        <FullPageSpinner label="Chargement des Pull Requests…" />
      ) : prs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line-strong bg-surface py-14 text-center text-sm text-fg-muted">
          Aucune Pull Request {state === "open" ? "ouverte" : state === "closed" ? "fermée" : ""} dans ce dépôt.
        </div>
      ) : (
        <>
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface shadow-card">
            {prs.map((pr) => (
              <PullRequestRow key={pr.number} pr={pr} owner={owner} repo={repo} />
            ))}
          </ul>
          {hasNext && (
            <div className="flex justify-center">
              <Button variant="secondary" onClick={loadMore} loading={loadingMore}>
                Charger plus
              </Button>
            </div>
          )}
        </>
      )}
      <RecentReviews />
    </div>
  );
}

export default function PullRequests() {
  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Pull Requests"
        subtitle="Choisis une Pull Request pour analyser les fichiers modifiés et repérer les problèmes qu'elle introduit."
      />
      <GitHubGate>{({ requireReconnect }) => <PullRequestsView requireReconnect={requireReconnect} />}</GitHubGate>
    </div>
  );
}
