import type { AnalysisDetail, Finding } from "../types";

export function makeFinding(overrides: Partial<Finding> = {}): Finding {
  return {
    id: 1,
    source: "bandit",
    rule_id: "B307",
    title: "B307: blacklist",
    category: "security",
    severity: "Medium",
    description: "Utilisation de eval().",
    line_number: 28,
    recommendation: null,
    original_code: null,
    corrected_code: null,
    confidence: "High",
    ...overrides,
  };
}

export function makeAnalysis(overrides: Partial<AnalysisDetail> = {}): AnalysisDetail {
  const findings = [
    makeFinding({ id: 1, severity: "High", title: "B602: shell=True", line_number: 15, recommendation: "Utilise une liste d'arguments." }),
    makeFinding({ id: 2, source: "ai", rule_id: null, severity: "Critical", title: "Entrée non validée", line_number: 27, corrected_code: "def calc(x: str) -> float: ...", confidence: "Medium" }),
    makeFinding({ id: 3, source: "ruff", rule_id: "F841", severity: "Low", category: "quality", title: "F841: variable inutilisée", line_number: 27 }),
  ];
  return {
    id: 7,
    project_name: "Mon projet",
    language: "python",
    source_type: "paste",
    quality_score: 53.5,
    security_score: 41,
    total_issues: findings.length,
    severity_counts: { Critical: 1, High: 1, Medium: 0, Low: 1 },
    created_at: "2026-12-07T19:56:15.041291",
    status: "completed",
    ai_mode: "live",
    summary: "Plusieurs risques de sécurité.",
    source_code: "import os\nprint(1)\n",
    findings,
    notices: ["Les problèmes de source 'ai' sont des suggestions POTENTIELLES."],
    ...overrides,
  };
}

import type { AnalysisSummary, DashboardStats } from "../types";

export function makeSummary(overrides: Partial<AnalysisSummary> = {}): AnalysisSummary {
  return {
    id: 1,
    project_name: "Projet A",
    language: "python",
    source_type: "paste",
    quality_score: 72,
    security_score: 60,
    total_issues: 4,
    severity_counts: { Critical: 0, High: 1, Medium: 1, Low: 2 },
    created_at: "2026-12-07T19:56:15",
    status: "completed",
    ai_mode: "demo",
    ...overrides,
  };
}

export function makeStats(overrides: Partial<DashboardStats> = {}): DashboardStats {
  return {
    total_analyses: 12,
    total_issues: 48,
    critical_issues: 3,
    avg_quality_score: 64.4,
    avg_security_score: 55,
    languages: [
      { language: "python", count: 8 },
      { language: "java", count: 3 },
      { language: "typescript", count: 1 },
    ],
    severity_distribution: { Critical: 3, High: 10, Medium: 15, Low: 20 },
    activity: Array.from({ length: 14 }, (_, i) => ({ date: `2026-12-${String(i + 1).padStart(2, "0")}`, count: i % 3 })),
    ...overrides,
  };
}
