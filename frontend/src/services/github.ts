import type {
  GitHubStatus,
  AnalysisDetail,
  PullRequestFilesResponse,
  PullRequestPage,
  PullRequestReview,
  RepoFilesResponse,
  RepoPage,
  ReviewSummary,
} from "../types";
import { api } from "./api";

const REVIEW_TIMEOUT_MS = 300_000; // une revue de plusieurs fichiers avec IA peut etre longue

export async function getGitHubStatus(): Promise<GitHubStatus> {
  const { data } = await api.get<GitHubStatus>("/api/github/status");
  return data;
}

export async function connectGitHub(token: string): Promise<GitHubStatus> {
  const { data } = await api.post<GitHubStatus>("/api/github/connect", { token });
  return data;
}

export async function disconnectGitHub(): Promise<void> {
  await api.delete("/api/github/connection");
}

export async function listRepositories(page = 1, perPage = 30): Promise<RepoPage> {
  const { data } = await api.get<RepoPage>("/api/github/repositories", { params: { page, per_page: perPage } });
  return data;
}

export async function listRepositoryFiles(owner: string, repo: string): Promise<RepoFilesResponse> {
  const { data } = await api.get<RepoFilesResponse>(`/api/github/repositories/${owner}/${repo}/files`);
  return data;
}

export interface AnalyzeFileOptions {
  path: string;
  useAi: boolean;
  consentExternalAi?: boolean;
}

export async function analyzeRepositoryFile(owner: string, repo: string, o: AnalyzeFileOptions): Promise<AnalysisDetail> {
  const { data } = await api.post<AnalysisDetail>(`/api/github/repositories/${owner}/${repo}/analyze`, {
    path: o.path,
    use_ai: o.useAi,
    consent_external_ai: o.consentExternalAi ?? false,
  });
  return data;
}

export async function listPullRequests(
  owner: string,
  repo: string,
  state: "open" | "closed" | "all",
  page = 1,
): Promise<PullRequestPage> {
  const { data } = await api.get<PullRequestPage>(`/api/github/pull-requests/${owner}/${repo}`, {
    params: { state, page, per_page: 20 },
  });
  return data;
}

export async function getPullRequestFiles(
  owner: string,
  repo: string,
  number: number | string,
  includePatch = false,
): Promise<PullRequestFilesResponse> {
  const { data } = await api.get<PullRequestFilesResponse>(`/api/github/pull-requests/${owner}/${repo}/${number}/files`, {
    params: { include_patch: includePatch },
  });
  return data;
}

export interface ReviewOptions {
  useAi: boolean;
  consentExternalAi?: boolean;
}

export async function reviewPullRequest(
  owner: string,
  repo: string,
  number: number | string,
  o: ReviewOptions,
): Promise<PullRequestReview> {
  const { data } = await api.post<PullRequestReview>(
    `/api/github/pull-requests/${owner}/${repo}/${number}/review`,
    { use_ai: o.useAi, consent_external_ai: o.consentExternalAi ?? false },
    { timeout: REVIEW_TIMEOUT_MS },
  );
  return data;
}

export async function listReviews(limit = 10, offset = 0): Promise<ReviewSummary[]> {
  const { data } = await api.get<ReviewSummary[]>("/api/github/reviews", { params: { limit, offset } });
  return data;
}

export async function getReview(id: number | string): Promise<PullRequestReview> {
  const { data } = await api.get<PullRequestReview>(`/api/github/reviews/${id}`);
  return data;
}

export async function deleteReview(id: number): Promise<void> {
  await api.delete(`/api/github/reviews/${id}`);
}
