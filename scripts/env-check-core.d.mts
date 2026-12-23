export interface EnvCheckResult {
  ok: boolean;
  report: string;
  errors: string[];
}

export const WEB_REQUIRED_VARS: readonly string[];
export const API_REQUIRED_VARS: readonly string[];
export const API_JWT_PAIR_VARS: readonly string[];

export type SupabaseKeyType =
  "empty" | "secret" | "legacy service_role" | "publishable" | "anon" | "unknown";

export function parseEnvContent(content: string): Map<string, string>;
export function classifySupabaseKey(rawValue: string): SupabaseKeyType;
export function evaluateEnvFiles(input: {
  webContent: string | null;
  apiContent: string | null;
}): EnvCheckResult;
