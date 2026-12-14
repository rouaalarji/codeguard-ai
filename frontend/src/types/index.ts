export type Severity = "Critical" | "High" | "Medium" | "Low";
export type Language = "python" | "javascript" | "typescript" | "java";
export type AiMode = "live" | "demo" | "disabled" | "failed" | "skipped_too_large";
export type FindingSource = "ruff" | "bandit" | "ai";

export interface User {
  id: number;
  username: string;
  email: string;
  created_at: string;
}

export interface Finding {
  id: number;
  source: FindingSource;
  rule_id: string | null;
  title: string;
  category: string;
  severity: Severity;
  description: string;
  line_number: number | null;
  recommendation: string | null;
  original_code: string | null;
  corrected_code: string | null;
  confidence: string | null;
}

export interface AnalysisSummary {
  id: number;
  project_name: string;
  language: string;
  source_type: string;
  quality_score: number | null;
  security_score: number | null;
  total_issues: number;
  severity_counts: Record<Severity, number>;
  created_at: string;
  status: string;
  ai_mode: AiMode;
}

export interface AnalysisDetail extends AnalysisSummary {
  summary: string | null;
  source_code: string | null;
  findings: Finding[];
  notices: string[];
}

export interface AnalysisCreatePayload {
  code: string;
  language: Language;
  project_name?: string;
  use_ai: boolean;
}

export interface HealthInfo {
  status: string;
  app: string;
  ai_mode: "live" | "demo";
}

export interface DashboardStats {
  total_analyses: number;
  total_issues: number;
  critical_issues: number;
  avg_quality_score: number | null;
  avg_security_score: number | null;
  languages: { language: string; count: number }[];
  severity_distribution: Record<Severity, number>;
  activity: { date: string; count: number }[];
}

// ---------------------------------------------------------------- GitHub
export interface GitHubStatus {
  connected: boolean;
  github_username: string | null;
  connected_at: string | null;
  warnings: string[];
}

export interface Repo {
  full_name: string;
  name: string;
  owner: string;
  private: boolean;
  fork: boolean;
  archived: boolean;
  description: string | null;
  language: string | null;
  default_branch: string | null;
  updated_at: string | null;
  html_url: string;
}

export interface RepoPage {
  items: Repo[];
  page: number;
  has_next: boolean;
}

export interface RepoFile {
  path: string;
  size: number;
  sha: string | null;
  language: Language;
}

export interface RepoFilesResponse {
  repository: string;
  ref: string;
  truncated: boolean;
  files: RepoFile[];
}

export interface PullRequest {
  number: number;
  title: string;
  state: "open" | "closed";
  merged: boolean;
  draft: boolean;
  author: string | null;
  created_at: string | null;
  updated_at: string | null;
  html_url: string;
  head_ref: string | null;
  head_sha: string | null;
  base_ref: string | null;
}

export interface PullRequestPage {
  items: PullRequest[];
  page: number;
  has_next: boolean;
}

export interface PullRequestFile {
  filename: string;
  previous_filename: string | null;
  status: string;
  additions: number;
  deletions: number;
  changes: number;
  analyzable: boolean;
  language: Language | null;
  patch: string | null;
  patch_too_large: boolean;
}

export interface PullRequestFilesResponse {
  pull_request: PullRequest;
  changed_files: number;
  additions: number;
  deletions: number;
  truncated: boolean;
  files: PullRequestFile[];
}

export interface ReviewFinding extends Finding {
  in_diff: boolean;
}

export interface ReviewFileResult {
  filename: string;
  status: string;
  language: Language | null;
  outcome: "analyzed" | "skipped" | "failed";
  reason: string | null;
  analysis_id: number | null;
  quality_score: number | null;
  security_score: number | null;
  total_issues: number;
  issues_in_diff: number;
  diff_available: boolean;
  findings: ReviewFinding[];
}

export interface PullRequestReview {
  id: number;
  repository: string;
  created_at: string;
  pull_request: PullRequest;
  ai_mode: AiMode;
  needs_attention: boolean;
  notices: string[];
  totals: {
    files_analyzed: number;
    files_skipped: number;
    files_failed: number;
    total_issues: number;
    issues_in_diff: number;
    severity_in_diff: Record<Severity, number>;
  };
  truncated: boolean;
  files: ReviewFileResult[];
}

export interface ReviewSummary {
  id: number;
  repository: string;
  pr_number: number;
  title: string;
  head_sha: string | null;
  created_at: string;
  ai_mode: AiMode;
  files_analyzed: number;
  total_issues: number;
  issues_in_diff: number;
}
