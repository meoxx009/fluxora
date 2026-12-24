import { getPublicEnv } from "@/lib/env";

export interface HealthStatus {
  status: "ok";
  service: string;
  env: string;
  config_loaded: boolean;
}

export interface MePayload {
  id: string;
  email: string | null;
}

export interface GeminiSmokePayload {
  ok: boolean;
  model: string;
  latency_ms: number;
  error?: string | null;
  available_models?: string[] | null;
}

function apiBaseUrl(): string {
  return getPublicEnv().NEXT_PUBLIC_API_URL.replace(/\/+$/, "");
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  accessToken?: string | null,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${apiBaseUrl()}${path}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`API ${path} failed with HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

export function fetchApiHealth(): Promise<HealthStatus> {
  return apiFetch<HealthStatus>("/health");
}

export interface DeleteAccountPayload {
  deleted: boolean;
  user_id: string;
}

export function fetchApiMe(accessToken: string): Promise<MePayload> {
  return apiFetch<MePayload>("/api/v1/me", { method: "GET" }, accessToken);
}

export function deleteAccountViaApi(
  accessToken: string,
  confirmation: string,
): Promise<DeleteAccountPayload> {
  return apiFetch<DeleteAccountPayload>(
    "/api/v1/me",
    {
      method: "DELETE",
      body: JSON.stringify({ confirmation }),
    },
    accessToken,
  );
}

export function runGeminiSmoke(accessToken: string): Promise<GeminiSmokePayload> {
  return apiFetch<GeminiSmokePayload>("/api/v1/ai/smoke", { method: "POST" }, accessToken);
}
