import type { User } from "../types";
import { api } from "./api";

export async function login(identifier: string, password: string): Promise<string> {
  // OAuth2 (Swagger): formulaire x-www-form-urlencoded avec le champ "username"
  const body = new URLSearchParams({ username: identifier, password });
  const { data } = await api.post<{ access_token: string }>("/api/auth/login", body);
  return data.access_token;
}

export async function register(username: string, email: string, password: string): Promise<User> {
  const { data } = await api.post<User>("/api/auth/register", { username, email, password });
  return data;
}

export async function fetchMe(): Promise<User> {
  const { data } = await api.get<User>("/api/auth/me");
  return data;
}
