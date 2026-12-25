import { getPublicEnv } from "@/lib/env";

export type ApiErrorKind =
  | "network"
  | "timeout"
  | "cancelled"
  | "unauthorized"
  | "not_found"
  | "rate_limited"
  | "validation"
  | "server";

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | null;
  readonly retryAfterSeconds: number | null;
  readonly retryable: boolean;

  constructor(params: {
    kind: ApiErrorKind;
    message: string;
    status?: number | null;
    retryAfterSeconds?: number | null;
    retryable?: boolean;
  }) {
    super(params.message);
    this.name = "ApiError";
    this.kind = params.kind;
    this.status = params.status ?? null;
    this.retryAfterSeconds = params.retryAfterSeconds ?? null;
    this.retryable =
      params.retryable ??
      (params.kind === "network" ||
        params.kind === "timeout" ||
        params.kind === "rate_limited" ||
        params.kind === "server");
  }
}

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

export interface DeleteAccountPayload {
  deleted: boolean;
  user_id: string;
}

export interface ApiRequestOptions extends RequestInit {
  accessToken?: string | null;
  timeoutMs?: number;
  externalSignal?: AbortSignal;
}

function apiBaseUrl(): string {
  return getPublicEnv().NEXT_PUBLIC_API_URL.replace(/\/+$/, "");
}

function mapHttpError(status: number, path: string, retryAfterHeader: string | null): ApiError {
  const retryAfterParsed = retryAfterHeader ? Number.parseInt(retryAfterHeader, 10) : NaN;
  const retryAfterSeconds =
    Number.isFinite(retryAfterParsed) && retryAfterParsed > 0 ? retryAfterParsed : null;

  if (status === 401 || status === 403) {
    return new ApiError({
      kind: "unauthorized",
      status,
      retryable: false,
      message: "Your session expired or is unauthorized. Please sign in again.",
    });
  }
  if (status === 404) {
    return new ApiError({
      kind: "not_found",
      status,
      retryable: false,
      message: `Requested endpoint (${path}) was not found.`,
    });
  }
  if (status === 429) {
    return new ApiError({
      kind: "rate_limited",
      status,
      retryAfterSeconds,
      retryable: true,
      message: retryAfterSeconds
        ? `Rate limit reached. Please retry in ${retryAfterSeconds}s.`
        : "Rate limit reached. Please wait a moment and retry.",
    });
  }
  if (status === 400 || status === 422) {
    return new ApiError({
      kind: "validation",
      status,
      retryable: false,
      message: "Request data was invalid. Check your inputs and try again.",
    });
  }
  return new ApiError({
    kind: "server",
    status,
    retryable: true,
    message: `Backend service error (HTTP ${status}). Please retry in a moment.`,
  });
}

/**
 * Shared typed API client with JWT propagation, AbortController timeout,
 * caller cancellation, and distinct error classification (never leaks tokens).
 */
export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { accessToken, timeoutMs = 15000, externalSignal, ...fetchOptions } = options;

  const controller = new AbortController();
  let timedOut = false;

  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timeoutId);
      throw new ApiError({
        kind: "cancelled",
        message: "Request cancelled.",
        retryable: true,
      });
    }
    externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }

  try {
    const headers = new Headers(fetchOptions.headers);
    if (accessToken) {
      headers.set("Authorization", `Bearer ${accessToken}`);
    }
    if (fetchOptions.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    const res = await fetch(`${apiBaseUrl()}${path}`, {
      ...fetchOptions,
      headers,
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) {
      throw mapHttpError(res.status, path, res.headers.get("Retry-After"));
    }

    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    if (timedOut) {
      throw new ApiError({
        kind: "timeout",
        message: `The server took longer than ${Math.round(timeoutMs / 1000)}s to respond. Please retry.`,
        retryable: true,
      });
    }
    if (externalSignal?.aborted || (err instanceof Error && err.name === "AbortError")) {
      throw new ApiError({
        kind: "cancelled",
        message: "Request cancelled.",
        retryable: true,
      });
    }
    throw new ApiError({
      kind: "network",
      message:
        "Could not reach the FLUXORA API (network, offline, or CORS error). Check your connection and retry.",
      retryable: true,
    });
  } finally {
    clearTimeout(timeoutId);
    externalSignal?.removeEventListener("abort", onExternalAbort);
  }
}

export function fetchApiHealth(): Promise<HealthStatus> {
  return apiRequest<HealthStatus>("/health", { method: "GET", timeoutMs: 8000 });
}

export function fetchApiMe(accessToken: string): Promise<MePayload> {
  return apiRequest<MePayload>("/api/v1/me", { method: "GET", accessToken });
}

export function deleteAccountViaApi(
  accessToken: string,
  confirmation: string,
): Promise<DeleteAccountPayload> {
  return apiRequest<DeleteAccountPayload>("/api/v1/me", {
    method: "DELETE",
    accessToken,
    body: JSON.stringify({ confirmation }),
  });
}

export function runGeminiSmoke(accessToken: string): Promise<GeminiSmokePayload> {
  return apiRequest<GeminiSmokePayload>("/api/v1/ai/smoke", {
    method: "POST",
    accessToken,
    timeoutMs: 20000,
  });
}
