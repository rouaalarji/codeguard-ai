import type {
  AnalysisDetail,
  AnalysisSummary,
  DashboardStats,
  Finding,
  PullRequest,
  PullRequestFilesResponse,
  PullRequestReview,
  Repo,
  ReviewFileResult,
  ReviewFinding,
} from "../types";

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

// ---------------------------------------------------------------- GitHub
export function makeRepo(overrides: Partial<Repo> = {}): Repo {
  return {
    full_name: "octocat/hello",
    name: "hello",
    owner: "octocat",
    private: false,
    fork: false,
    archived: false,
    description: "Mon dépôt de démonstration",
    language: "Python",
    default_branch: "main",
    updated_at: "2026-12-01T10:00:00Z",
    html_url: "https://github.com/octocat/hello",
    ...overrides,
  };
}

export function makePullRequest(overrides: Partial<PullRequest> = {}): PullRequest {
  return {
    number: 5,
    title: "Ajoute le login",
    state: "open",
    merged: false,
    draft: false,
    author: "octocat",
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-02T10:00:00Z",
    html_url: "https://github.com/octocat/hello/pull/5",
    head_ref: "feature/login",
    head_sha: "abc123",
    base_ref: "main",
    ...overrides,
  };
}

export function makePullFiles(overrides: Partial<PullRequestFilesResponse> = {}): PullRequestFilesResponse {
  return {
    pull_request: makePullRequest(),
    changed_files: 3,
    additions: 24,
    deletions: 3,
    truncated: false,
    files: [
      { filename: "src/auth.py", previous_filename: null, status: "modified", additions: 4, deletions: 0, changes: 4, analyzable: true, language: "python", patch: null, patch_too_large: false },
      { filename: "README.md", previous_filename: null, status: "modified", additions: 1, deletions: 1, changes: 2, analyzable: false, language: null, patch: null, patch_too_large: false },
    ],
    ...overrides,
  };
}

export function makeReviewFinding(overrides: Partial<ReviewFinding> = {}): ReviewFinding {
  return {
    id: 1, source: "bandit", rule_id: "B602", title: "B602: subprocess shell=True", category: "security",
    severity: "High", description: "shell=True détecté.", line_number: 5, recommendation: "Utilise une liste d'arguments.",
    original_code: null, corrected_code: null, confidence: "High", in_diff: true, ...overrides,
  };
}

export function makeReviewFile(overrides: Partial<ReviewFileResult> = {}): ReviewFileResult {
  return {
    filename: "src/auth.py", status: "modified", language: "python", outcome: "analyzed", reason: null, analysis_id: 12,
    quality_score: 70, security_score: 60, total_issues: 2, issues_in_diff: 1, diff_available: true,
    findings: [
      makeReviewFinding({ id: 1, title: "B602: subprocess shell=True", in_diff: true }),
      makeReviewFinding({ id: 2, title: "B307: eval utilisé", severity: "Medium", line_number: 9, in_diff: false }),
    ],
    ...overrides,
  };
}

export function makeReview(overrides: Partial<PullRequestReview> = {}): PullRequestReview {
  return {
    id: 3,
    repository: "octocat/hello",
    created_at: "2026-12-07T19:56:15",
    pull_request: makePullRequest(),
    ai_mode: "demo",
    needs_attention: true,
    notices: ["Les remarques « dans le diff » portent sur les lignes ajoutées par la Pull Request."],
    totals: { files_analyzed: 1, files_skipped: 1, files_failed: 0, total_issues: 2, issues_in_diff: 1, severity_in_diff: { Critical: 0, High: 1, Medium: 0, Low: 0 } },
    truncated: false,
    files: [
      makeReviewFile(),
      { filename: "README.md", status: "modified", language: null, outcome: "skipped", reason: "Type de fichier non analysé.", analysis_id: null, quality_score: null, security_score: null, total_issues: 0, issues_in_diff: 0, diff_available: true, findings: [] },
    ],
    ...overrides,
  };
}
