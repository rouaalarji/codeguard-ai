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
