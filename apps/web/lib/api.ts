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
  /** Maximum transient retries (network / 502 / 503 / 504 only). Never retries 401/403/404/400/422/429. */
  retries?: number;
  retryDelayMs?: number;
}

const TRANSIENT_HTTP_STATUSES = new Set([502, 503, 504]);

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
  if (status === 409) {
    return new ApiError({
      kind: "validation",
      status,
      retryable: false,
      message: "This record already exists.",
    });
  }
  return new ApiError({
    kind: "server",
    status,
    retryable: true,
    message: `Backend service error (HTTP ${status}). Please retry in a moment.`,
  });
}

function sleepAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new ApiError({ kind: "cancelled", message: "Request cancelled.", retryable: true }));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new ApiError({ kind: "cancelled", message: "Request cancelled.", retryable: true }));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function isTransientRetryable(err: ApiError): boolean {
  if (err.kind === "network") return true;
  if (err.kind === "server" && err.status !== null && TRANSIENT_HTTP_STATUSES.has(err.status)) {
    return true;
  }
  return false;
}

/**
 * Shared low-level fetch wrapper returning the raw `Response` (for JSON or binary downloads).
 * Enforces JWT propagation, AbortController timeout, cancellation, controlled transient retry,
 * and typed `ApiError` classification without ever leaking tokens.
 */
export async function apiFetchRaw(
  path: string,
  options: ApiRequestOptions = {},
): Promise<Response> {
  const {
    accessToken,
    timeoutMs = 15000,
    externalSignal,
    retries = 0,
    retryDelayMs = 350,
    ...fetchOptions
  } = options;

  const maxAttempts = Math.max(1, 1 + Math.min(2, Math.max(0, retries)));
  let lastError: ApiError | null = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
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

      return res;
    } catch (err) {
      let apiErr: ApiError;
      if (err instanceof ApiError) {
        apiErr = err;
      } else if (timedOut) {
        apiErr = new ApiError({
          kind: "timeout",
          message: `The server took longer than ${Math.round(timeoutMs / 1000)}s to respond. Please retry.`,
          retryable: true,
        });
      } else if (externalSignal?.aborted || (err instanceof Error && err.name === "AbortError")) {
        apiErr = new ApiError({
          kind: "cancelled",
          message: "Request cancelled.",
          retryable: true,
        });
      } else {
        apiErr = new ApiError({
          kind: "network",
          message:
            "Could not reach the FLUXORA API (network, offline, or CORS error). Check your connection and retry.",
          retryable: true,
        });
      }

      lastError = apiErr;
      const canRetry = attempt < maxAttempts - 1 && isTransientRetryable(apiErr);
      if (!canRetry) {
        throw apiErr;
      }
      await sleepAbortable(retryDelayMs * (attempt + 1), externalSignal);
    } finally {
      clearTimeout(timeoutId);
      externalSignal?.removeEventListener("abort", onExternalAbort);
    }
  }

  throw (
    lastError ??
    new ApiError({
      kind: "network",
      message: "Request failed unexpectedly.",
      retryable: true,
    })
  );
}

/**
 * Shared typed JSON API client built on `apiFetchRaw`.
 */
export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const res = await apiFetchRaw(path, options);
  try {
    return (await res.json()) as T;
  } catch {
    throw new ApiError({
      kind: "server",
      status: res.status,
      retryable: true,
      message: "Received an invalid JSON response from the FLUXORA API.",
    });
  }
}

export function fetchApiHealth(): Promise<HealthStatus> {
  return apiRequest<HealthStatus>("/health", { method: "GET", timeoutMs: 8000, retries: 1 });
}

export function fetchApiMe(accessToken: string): Promise<MePayload> {
  return apiRequest<MePayload>("/api/v1/me", { method: "GET", accessToken, retries: 1 });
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
