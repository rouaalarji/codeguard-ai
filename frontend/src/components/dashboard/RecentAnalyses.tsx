import { ArrowRight, FileSearch } from "lucide-react";
import { Link } from "react-router-dom";
import type { AnalysisSummary } from "../../types";
import { AnalysisTable } from "../analysis/AnalysisTable";

export function RecentAnalyses({ analyses }: { analyses: AnalysisSummary[] }) {
  if (analyses.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-xl border border-dashed border-line-strong bg-surface py-14 text-center">
        <FileSearch className="mb-3 size-8 text-fg-subtle" aria-hidden="true" />
        <p className="text-sm text-fg-muted">Aucune analyse pour le moment.</p>
        <Link to="/analysis/new" className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-accent-text hover:text-accent-hover">
          Lance ta première analyse
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    );
  }
  return <AnalysisTable analyses={analyses} />;
}
