import type {
  AnalysisCreatePayload,
  AnalysisDetail,
  AnalysisSummary,
  HealthInfo,
} from "../types";
import { api } from "./api";

export async function createAnalysis(payload: AnalysisCreatePayload): Promise<AnalysisDetail> {
  const { data } = await api.post<AnalysisDetail>("/api/analysis/code", payload);
  return data;
}

export async function uploadAnalysis(
  file: File,
  options: { projectName?: string; useAi: boolean },
): Promise<AnalysisDetail> {
  const form = new FormData();
  form.append("file", file);
  if (options.projectName) form.append("project_name", options.projectName);
  form.append("use_ai", String(options.useAi));
  const { data } = await api.post<AnalysisDetail>("/api/analysis/upload", form);
  return data;
}

export async function listAnalyses(limit = 20, offset = 0): Promise<AnalysisSummary[]> {
  const { data } = await api.get<AnalysisSummary[]>("/api/analysis", { params: { limit, offset } });
  return data;
}

export async function getAnalysis(id: number | string): Promise<AnalysisDetail> {
  const { data } = await api.get<AnalysisDetail>(`/api/analysis/${id}`);
  return data;
}

export async function deleteAnalysis(id: number): Promise<void> {
  await api.delete(`/api/analysis/${id}`);
}

export async function getHealth(): Promise<HealthInfo> {
  const { data } = await api.get<HealthInfo>("/api/health");
  return data;
}
