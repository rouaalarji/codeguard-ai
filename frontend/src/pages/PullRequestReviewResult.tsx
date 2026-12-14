import { ArrowLeft, ArrowRight, Bug, ExternalLink, FileCode2, FileSearch, GitPullRequestArrow, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AiModeBadge } from "../components/analysis/AiModeBadge";
import { IssueCard } from "../components/analysis/IssueCard";
import { SeverityCounts } from "../components/analysis/SeverityCounts";
import { Alert } from "../components/common/Alert";
import { Button } from "../components/common/Button";
import { FullPageSpinner } from "../components/common/Spinner";
import { StatCard } from "../components/dashboard/StatCard";
import { ReportMenu } from "../components/reports/ReportMenu";
import { formatDate } from "../lib/format";
import { FILE_STATUS, prState } from "../lib/github";
import { scoreColor } from "../lib/severity";
import { TONE_BADGE } from "../lib/tones";
import { deleteReview, getReview } from "../services/github";
import { getErrorMessage } from "../services/api";
import type { PullRequestReview, ReviewFileResult } from "../types";

function FileSection({ file }: { file: ReviewFileResult }) {
  const [showOthers, setShowOthers] = useState(false);
  const st = FILE_STATUS[file.status] ?? { label: file.status, tone: "slate" as const };
  const inDiff = file.findings.filter((f) => f.in_diff);
  const others = file.findings.filter((f) => !f.in_diff);
  const score = scoreColor(file.quality_score);

  return (
    <section className="rounded-xl border border-line bg-surface shadow-card" aria-label={file.filename}>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-5 py-4">
        <FileCode2 className="size-4 shrink-0 text-fg-subtle" aria-hidden="true" />
        <h3 className="min-w-0 flex-1 truncate font-mono text-[13.5px] font-medium text-fg">{file.filename}</h3>
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${TONE_BADGE[st.tone]}`}>{st.label}</span>
        <span className={`text-sm font-semibold tabular-nums ${score.text}`} aria-label={`Score de qualité ${file.quality_score ?? "non disponible"}`}>
          {file.quality_score === null ? "—" : Math.round(file.quality_score)}
        </span>
        {file.analysis_id !== null && (
          <Link to={`/analysis/${file.analysis_id}`} className="inline-flex items-center gap-1 text-xs font-medium text-accent-text hover:text-accent-hover">
            Analyse complète <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        )}
      </header>

      <div className="space-y-3 p-5">
        <p className="text-sm text-fg-muted">
          <strong className="font-semibold text-fg">{file.issues_in_diff}</strong> problème{file.issues_in_diff > 1 ? "s" : ""} sur les lignes ajoutées,{" "}
          {file.total_issues} au total dans le fichier.
        </p>
        {!file.diff_available && <Alert tone="warning">Le diff de ce fichier est indisponible : les remarques ne sont pas classées.</Alert>}

        {inDiff.length === 0 && file.diff_available && (
          <p className="rounded-lg bg-tone-green-soft px-4 py-3 text-sm text-tone-green-text">Aucun problème sur les lignes ajoutées par la Pull Request.</p>
        )}
        {inDiff.map((f, i) => (
          <IssueCard key={f.id} finding={f} language={file.language ?? undefined} defaultOpen={i === 0} />
        ))}

        {others.length > 0 && (
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowOthers((v) => !v)}
              aria-expanded={showOthers}
              className="text-sm font-medium text-accent-text hover:text-accent-hover"
            >
              {showOthers ? "Masquer" : "Afficher"} les {others.length} autre{others.length > 1 ? "s" : ""} remarque{others.length > 1 ? "s" : ""} (déjà présentes avant la PR)
            </button>
            {showOthers && (
              <div className="mt-3 space-y-3">
                {others.map((f) => (
                  <IssueCard key={f.id} finding={f} language={file.language ?? undefined} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

export default function PullRequestReviewResult() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [review, setReview] = useState<PullRequestReview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setReview(null);
    setError(null);
    getReview(id)
      .then((r) => !cancelled && setReview(r))
      .catch((err) => {
        if (cancelled) return;
        const status = (err as { response?: { status?: number } }).response?.status;
        setError(status === 404 ? "Revue introuvable." : getErrorMessage(err));
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function remove() {
    if (!review) return;
    setDeleting(true);
    try {
      await deleteReview(review.id);
      navigate("/pull-requests", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
      setDeleting(false);
      setConfirming(false);
    }
  }

  if (error) {
    return (
      <div className="space-y-4">
        <Alert tone="error">{error}</Alert>
        <Link to="/pull-requests" className="inline-flex items-center gap-2 text-sm text-accent-text hover:text-accent-hover">
          <ArrowLeft className="size-4" aria-hidden="true" /> Retour aux Pull Requests
        </Link>
      </div>
    );
  }
  if (!review) return <FullPageSpinner label="Chargement de la revue…" />;

  const pr = review.pull_request;
  const state = prState(pr);
  const analyzed = review.files.filter((f) => f.outcome === "analyzed").sort((a, b) => b.issues_in_diff - a.issues_in_diff);
  const notAnalyzed = review.files.filter((f) => f.outcome !== "analyzed");

  return (
    <div className="animate-fade-up">
      <Link to={`/pull-requests?repo=${encodeURIComponent(review.repository)}`} className="mb-4 inline-flex items-center gap-2 text-sm text-fg-muted transition-colors hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden="true" /> Pull Requests
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm text-fg-subtle">
            {review.repository} #{pr.number}
          </p>
          <h1 className="mt-1 text-[26px] font-semibold leading-tight tracking-tight text-fg">{pr.title}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-fg-muted">
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${TONE_BADGE[state.tone]}`}>{state.label}</span>
            <AiModeBadge mode={review.ai_mode} />
            {pr.author && <span>par {pr.author}</span>}
            {pr.head_ref && (
              <span className="inline-flex items-center gap-1.5 font-mono text-xs">
                {pr.head_ref}
                <ArrowRight className="size-3" aria-hidden="true" />
                {pr.base_ref}
              </span>
            )}
            <span>revue du {formatDate(review.created_at)}</span>
            <a href={pr.html_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-accent-text hover:text-accent-hover">
              Voir sur GitHub <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ReportMenu kind="review" id={review.id} />
          {confirming ? (
            <div role="group" aria-label="Confirmer la suppression" className="flex items-center gap-2">
              <span className="text-sm text-fg-muted">Supprimer cette revue ?</span>
              <Button size="sm" variant="danger" onClick={remove} loading={deleting}>
                Oui
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirming(false)} disabled={deleting}>
                Annuler
              </Button>
            </div>
          ) : (
            <Button variant="ghost" onClick={() => setConfirming(true)} icon={<Trash2 className="size-4" />} aria-label="Supprimer la revue">
              Supprimer
            </Button>
          )}
        </div>
      </div>

      <div className="mb-6">
        {review.needs_attention ? (
          <Alert tone="warning">
            <strong className="font-semibold">À examiner en priorité.</strong> Au moins un problème critique ou élevé porte sur une ligne ajoutée par cette Pull
            Request.
          </Alert>
        ) : (
          <Alert tone="success">
            <strong className="font-semibold">Aucun problème critique ou élevé sur les lignes ajoutées.</strong> Les autres remarques restent à vérifier.
          </Alert>
        )}
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={FileSearch} label="Fichiers analysés" value={review.totals.files_analyzed} hint={`sur ${review.files.length} modifiés`} />
        <StatCard
          icon={GitPullRequestArrow}
          label="Problèmes sur les lignes ajoutées"
          value={review.totals.issues_in_diff}
          tone={review.totals.issues_in_diff > 0 ? "orange" : "green"}
        />
        <StatCard icon={Bug} label="Problèmes au total" value={review.totals.total_issues} hint="y compris le code déjà présent" />
        <div className="rounded-xl border border-line bg-surface p-5 shadow-card">
          <p className="mb-3 text-sm font-medium text-fg-muted">Gravité (lignes ajoutées)</p>
          <SeverityCounts counts={review.totals.severity_in_diff} />
        </div>
      </div>

      <div className="mb-8 space-y-3">
        {review.notices.map((n) => (
          <Alert key={n} tone="info">
            {n}
          </Alert>
        ))}
      </div>

      <div className="space-y-5">
        {analyzed.map((f) => (
          <FileSection key={f.filename} file={f} />
        ))}
      </div>

      {notAnalyzed.length > 0 && (
        <section className="mt-8" aria-label="Fichiers non analysés">
          <h2 className="mb-3 text-sm font-semibold text-fg">Fichiers non analysés ({notAnalyzed.length})</h2>
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface shadow-card">
            {notAnalyzed.map((f) => (
              <li key={f.filename} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-sm">
                <span className="min-w-0 flex-1 truncate font-mono text-[13px] text-fg">{f.filename}</span>
                <span className={f.outcome === "failed" ? "text-tone-red-text" : "text-fg-subtle"}>
                  {f.outcome === "failed" ? "En échec : " : ""}
                  {f.reason}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
