import type { DashboardStats } from "../types";
import { api } from "./api";

export async function getDashboardStats(days = 14): Promise<DashboardStats> {
  const { data } = await api.get<DashboardStats>("/api/dashboard/stats", { params: { days } });
  return data;
}
