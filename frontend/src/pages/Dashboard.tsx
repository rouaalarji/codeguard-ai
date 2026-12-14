import { ArrowRight, Bug, Gauge, Plus, ScanSearch, ShieldAlert } from "lucide-react";
import { Suspense, lazy, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Alert } from "../components/common/Alert";
import { ButtonLink } from "../components/common/Button";
import { PageHeader } from "../components/common/PageHeader";
import { FullPageSpinner } from "../components/common/Spinner";
import { LanguagesCard } from "../components/dashboard/LanguagesCard";
import { RecentAnalyses } from "../components/dashboard/RecentAnalyses";
import { StatCard } from "../components/dashboard/StatCard";
import { useAuth } from "../hooks/useAuth";
import { scoreColor } from "../lib/severity";
import type { Tone } from "../lib/tones";
import { listAnalyses } from "../services/analysis";
import { getErrorMessage } from "../services/api";
import { getDashboardStats } from "../services/dashboard";
import type { AnalysisSummary, DashboardStats } from "../types";

const DashboardCharts = lazy(() => import("../components/charts/DashboardCharts"));

function qualityTone(score: number | null): Tone {
  return score === null ? "accent" : scoreColor(score).tone;
}

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recent, setRecent] = useState<AnalysisSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getDashboardStats(14), listAnalyses(5)])
      .then(([s, r]) => {
        if (cancelled) return;
        setStats(s);
        setRecent(r);
      })
      .catch((err) => !cancelled && setError(getErrorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="animate-fade-up">
      <PageHeader
        title={`Bonjour, ${user?.username ?? ""}`}
        subtitle="Voici un aperçu de tes revues de code."
        actions={
          <ButtonLink to="/analysis/new" icon={<Plus className="size-4" />}>
            Nouvelle analyse
          </ButtonLink>
        }
      />

      {error ? (
        <Alert tone="error">{error}</Alert>
      ) : !stats || !recent ? (
        <FullPageSpinner label="Chargement du tableau de bord…" />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon={ScanSearch} label="Analyses réalisées" value={stats.total_analyses} />
            <StatCard icon={Bug} label="Problèmes détectés" value={stats.total_issues} />
            <StatCard
              icon={ShieldAlert}
              label="Vulnérabilités critiques"
              value={stats.critical_issues}
              tone={stats.critical_issues > 0 ? "red" : "green"}
              hint={stats.critical_issues > 0 ? "À traiter en priorité" : "Aucune pour le moment"}
            />
            <StatCard
              icon={Gauge}
              label="Score qualité moyen"
              value={stats.avg_quality_score === null ? "—" : Math.round(stats.avg_quality_score)}
              tone={qualityTone(stats.avg_quality_score)}
              hint={stats.avg_quality_score === null ? "Lance une analyse pour l'obtenir" : "sur 100"}
            />
          </div>

          <Suspense fallback={<FullPageSpinner label="Chargement des graphiques…" />}>
            <DashboardCharts stats={stats} />
          </Suspense>

          <div className="grid gap-4 lg:grid-cols-3">
            <LanguagesCard languages={stats.languages} />
            <section className="min-w-0 lg:col-span-2" aria-label="Analyses récentes">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-fg">Analyses récentes</h2>
                <Link to="/history" className="inline-flex items-center gap-1 text-xs font-medium text-accent-text hover:text-accent-hover">
                  Tout voir
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </div>
              <RecentAnalyses analyses={recent} />
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
