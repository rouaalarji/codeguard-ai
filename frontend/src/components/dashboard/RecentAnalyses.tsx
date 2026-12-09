import { FileSearch } from "lucide-react";
import { Link } from "react-router-dom";
import type { AnalysisSummary } from "../../types";
import { AnalysisTable } from "../analysis/AnalysisTable";

export function RecentAnalyses({ analyses }: { analyses: AnalysisSummary[] }) {
  if (analyses.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-dashed border-line py-14 text-center">
        <FileSearch className="mb-3 size-8 text-slate-500" aria-hidden="true" />
        <p className="text-sm text-slate-300">Aucune analyse pour le moment.</p>
        <Link to="/analysis/new" className="mt-2 text-sm font-medium text-brand-300 hover:text-brand-400">
          Lance ta première analyse →
        </Link>
      </div>
    );
  }
  return <AnalysisTable analyses={analyses} />;
}
