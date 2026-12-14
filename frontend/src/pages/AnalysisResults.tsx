import { ArrowLeft, FileText, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AiModeBadge } from "../components/analysis/AiModeBadge";
import { IssueList } from "../components/analysis/IssueList";
import { SeverityCounts } from "../components/analysis/SeverityCounts";
import { ScoreGauge } from "../components/charts/ScoreGauge";
import { Alert } from "../components/common/Alert";
import { ButtonLink } from "../components/common/Button";
import { FullPageSpinner } from "../components/common/Spinner";
import { ReportMenu } from "../components/reports/ReportMenu";
import { SourceViewer } from "../components/editor/SourceViewer";
import type { SourceViewerHandle } from "../components/editor/SourceViewer";
import { formatDate } from "../lib/format";
import { languageLabel } from "../lib/languages";
import { getAnalysis } from "../services/analysis";
import { getErrorMessage } from "../services/api";
import type { AnalysisDetail } from "../types";

const WARNING_MODES = ["demo", "failed", "skipped_too_large"];

export default function AnalysisResults() {
  const { id } = useParams();
  const [analysis, setAnalysis] = useState<AnalysisDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const viewerRef = useRef<SourceViewerHandle>(null);
  const viewerBox = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    setAnalysis(null);
    setError(null);
    getAnalysis(id ?? "")
      .then((a) => !cancelled && setAnalysis(a))
      .catch((err) => {
        if (cancelled) return;
        const status = (err as { response?: { status?: number } }).response?.status;
        setError(status === 404 ? "Analyse introuvable." : getErrorMessage(err));
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  function goToLine(line: number) {
    viewerBox.current?.scrollIntoView?.({ behavior: "smooth", block: "center" });
    viewerRef.current?.revealLine(line);
  }

  if (error) {
    return (
      <div className="space-y-4">
        <Alert tone="error">{error}</Alert>
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-accent-text hover:text-accent-hover">
          <ArrowLeft className="size-4" aria-hidden="true" /> Retour au tableau de bord
        </Link>
      </div>
    );
  }
  if (!analysis) return <FullPageSpinner label="Chargement de l'analyse…" />;

  const failed = analysis.status === "failed";

  return (
    <div className="animate-fade-up">
      <Link to="/" className="mb-4 inline-flex items-center gap-2 text-sm text-fg-muted transition hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden="true" /> Tableau de bord
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold tracking-tight text-fg">{analysis.project_name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-fg-muted">
            <span className="rounded-md bg-surface-2 px-2 py-0.5 text-xs font-medium text-fg ring-1 ring-line">
              {languageLabel(analysis.language)}
            </span>
            <span>{formatDate(analysis.created_at)}</span>
            <AiModeBadge mode={analysis.ai_mode} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ReportMenu kind="analysis" id={analysis.id} />
          <ButtonLink to="/analysis/new" variant="secondary" icon={<Plus className="size-4" />}>
            Nouvelle analyse
          </ButtonLink>
        </div>
      </div>

      <div className="mb-6 space-y-3">
        {failed && (
          <Alert tone="error">
            Les outils d'analyse ont échoué : aucun score n'est calculé. Réessaie ou vérifie le code envoyé.
          </Alert>
        )}
        {analysis.notices.map((n) => (
          <Alert key={n} tone={WARNING_MODES.includes(analysis.ai_mode) || n.startsWith("Outil en erreur") ? "warning" : "info"}>
            {n}
          </Alert>
        ))}
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <ScoreGauge label="Score de qualité" score={analysis.quality_score} />
        <ScoreGauge label="Score de sécurité" score={analysis.security_score} hint="problèmes de sécurité pondérés" />
        <div className="rounded-xl border border-line bg-surface shadow-card p-5 sm:col-span-2 xl:col-span-1">
          <p className="text-sm font-medium text-fg">Problèmes détectés</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums text-fg">{analysis.total_issues}</p>
          <div className="mt-3">
            <SeverityCounts counts={analysis.severity_counts} />
          </div>
        </div>
      </div>

      {analysis.summary && (
        <section className="mb-6 rounded-2xl border border-accent-ring/50 bg-accent-soft p-5" aria-label="Résumé de l'IA">
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-accent-text">
            <FileText className="size-4" aria-hidden="true" /> Résumé de l'IA
          </h2>
          <p className="whitespace-pre-line text-sm leading-relaxed text-fg-muted">{analysis.summary}</p>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div ref={viewerBox} className="h-[55vh] min-w-0 scroll-mt-6 lg:sticky lg:top-8 lg:h-[calc(100vh-4rem)]">
          {analysis.source_code ? (
            <SourceViewer ref={viewerRef} code={analysis.source_code} language={analysis.language} findings={analysis.findings} />
          ) : (
            <Alert tone="warning">Le code source n'est pas disponible pour cette analyse.</Alert>
          )}
        </div>
        <div className="min-w-0">
          <IssueList findings={analysis.findings} onGoToLine={goToLine} language={analysis.language} />
        </div>
      </div>
    </div>
  );
}
