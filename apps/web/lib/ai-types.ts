import { ApiError, apiRequest } from "@/lib/api";

export type AnalysisTarget =
  | "stage_idea"
  | "stage_planning"
  | "stage_ongoing"
  | "module_radar"
  | "module_finance"
  | "module_simulator"
  | "module_legal"
  | "module_suppliers"
  | "module_blueprint";

export type AnalysisTier = "complex" | "general" | "fast";
export type AIProvenance = "gemini" | "template_fallback";
export type BusinessStage = "idea" | "planning" | "ongoing";

export interface StructuredBusinessInsight {
  business_summary: string;
  current_situation: string;
  key_findings: string[];
  opportunities: string[];
  risks: string[];
  recommended_actions: string[];
  expected_impact: string;
  next_steps: string[];
}

export interface AIUsageMetrics {
  prompt_tokens: number;
  output_tokens: number;
  total_tokens: number;
  latency_ms: number;
  gemini_ms?: number;
  attempts: number;
  fallback_used: boolean;
  cache_hit?: boolean;
  prompt_version?: string;
}

export interface AIAnalysisRequest {
  target: AnalysisTarget;
  idea_id?: string | null;
  category_id?: string | null;
  city_id?: string | null;
  business_stage?: BusinessStage | null;
  context_data: Record<string, unknown>;
}

export interface AIAnalysisResponse {
  target: AnalysisTarget;
  tier: AnalysisTier;
  source: AIProvenance;
  label: string;
  model: string | null;
  structured: StructuredBusinessInsight;
  stage_details: Record<string, unknown> | null;
  missing_fields: string[];
  sourced_vs_assumed: string[];
  rejection_reason: string | null;
  error_code: string | null;
  retryable: boolean;
  cache_hit?: boolean;
  usage: AIUsageMetrics;
  generated_at: string;
}

export const STRUCTURED_SECTION_LABELS: ReadonlyArray<{
  key: keyof StructuredBusinessInsight;
  title: string;
  kind: "text" | "list";
}> = [
  { key: "business_summary", title: "Business Summary", kind: "text" },
  { key: "current_situation", title: "Current Situation", kind: "text" },
  { key: "key_findings", title: "Key Findings", kind: "list" },
  { key: "opportunities", title: "Opportunities", kind: "list" },
  { key: "risks", title: "Risks", kind: "list" },
  { key: "recommended_actions", title: "Recommended Actions", kind: "list" },
  { key: "expected_impact", title: "Expected Impact", kind: "text" },
  { key: "next_steps", title: "Next Steps", kind: "list" },
];

// Per-session, strictly user-scoped client cache + in-flight request deduplication.
const clientInsightCache = new Map<string, { at: number; data: AIAnalysisResponse }>();
const clientInflight = new Map<string, Promise<AIAnalysisResponse>>();
const CLIENT_CACHE_TTL_MS = 5 * 60 * 1000;

export function clearClientAiCache(): void {
  clientInsightCache.clear();
  clientInflight.clear();
}

export function stableSerialize(value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableSerialize(item)).join(",")}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== null && v !== undefined && v !== "")
    .sort(([a], [b]) => a.localeCompare(b));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableSerialize(v)}`).join(",")}}`;
}

export function buildClientCacheKey(userScope: string, payload: AIAnalysisRequest): string {
  return JSON.stringify([
    userScope,
    payload.idea_id ?? "",
    payload.target,
    payload.category_id ?? "",
    payload.city_id ?? "",
    payload.business_stage ?? "",
    stableSerialize(payload.context_data),
  ]);
}

function isValidInsightPayload(value: unknown): value is AIAnalysisResponse {
  if (!value || typeof value !== "object") return false;
  const obj = value as Record<string, unknown>;
  if (obj.source !== "gemini" && obj.source !== "template_fallback") return false;
  if (!obj.structured || typeof obj.structured !== "object") return false;
  return true;
}

export async function requestBusinessInsight(
  payload: AIAnalysisRequest,
  accessToken: string,
  options: { userScope?: string; signal?: AbortSignal; forceRefresh?: boolean } = {},
): Promise<AIAnalysisResponse> {
  const userScope = options.userScope ?? "";
  const canCache = Boolean(userScope) && !options.forceRefresh;
  const dedupeKey = userScope ? buildClientCacheKey(userScope, payload) : null;
  const cacheKey = canCache ? dedupeKey : null;

  if (cacheKey) {
    const hit = clientInsightCache.get(cacheKey);
    if (hit && Date.now() - hit.at < CLIENT_CACHE_TTL_MS) {
      return {
        ...hit.data,
        cache_hit: true,
        usage: { ...hit.data.usage, cache_hit: true, latency_ms: 0 },
      };
    }
  }
  if (dedupeKey) {
    const existing = clientInflight.get(dedupeKey);
    if (existing) {
      return existing;
    }
  }

  const reqPromise = apiRequest<AIAnalysisResponse>("/api/v1/ai/analyze", {
    method: "POST",
    accessToken,
    timeoutMs: 18000,
    retries: 1,
    retryDelayMs: 400,
    externalSignal: options.signal,
    body: JSON.stringify(payload),
  })
    .then((data) => {
      if (!isValidInsightPayload(data)) {
        throw new ApiError({
          kind: "server",
          retryable: true,
          message: "Received an incomplete AI response. Deterministic figures remain valid.",
        });
      }
      if (cacheKey && data.source === "gemini") {
        clientInsightCache.set(cacheKey, { at: Date.now(), data });
      }
      return data;
    })
    .finally(() => {
      if (dedupeKey) {
        clientInflight.delete(dedupeKey);
      }
    });

  if (dedupeKey) {
    clientInflight.set(dedupeKey, reqPromise);
  }
  return reqPromise;
}

export { ApiError };

export function buildDemoFallbackInsight(
  target: AnalysisTarget,
  title: string,
  summaryLines: string[],
): AIAnalysisResponse {
  const now = new Date().toISOString();
  const isLegal = target === "module_legal";
  const isSupplier = target === "module_suppliers";
  return {
    target,
    tier:
      target === "module_radar"
        ? "fast"
        : target === "module_blueprint" || target.startsWith("stage_")
          ? "complex"
          : "general",
    source: "template_fallback",
    label: "Demo fallback (offline — Gemini not called)",
    model: null,
    structured: {
      business_summary: `Offline contextual preview for ${title}. Guest demo never triggers paid Gemini API calls.`,
      current_situation:
        summaryLines[0] ??
        "Deterministic module outputs remain active and computed strictly from sample inputs.",
      key_findings:
        summaryLines.length > 0
          ? summaryLines
          : ["Sign in to run live grounded Gemini analysis on your saved workspace."],
      opportunities: [
        "Adjust inputs in this module to test assumptions deterministically.",
        "Sign in to run contextual AI explanations grounded in your saved data.",
      ],
      risks: [
        isLegal
          ? "Legal information is guidance, not legal advice."
          : isSupplier
            ? "Curated from public sources. Not a quality guarantee."
            : "Sample assumptions are not predictions or guaranteed results.",
      ],
      recommended_actions: [
        "Replace sample values with verified local quotes before investing.",
        "Review sourced vs assumed notes before making a decision.",
      ],
      expected_impact: "No profit or revenue impact is claimed in offline demo mode.",
      next_steps: [
        "Sign up to save your own business workspace.",
        "Run live grounded AI explanation from inside your authenticated module.",
      ],
    },
    stage_details: null,
    missing_fields: [],
    sourced_vs_assumed: [
      "Demo mode uses local sample data only — zero paid API calls and zero DB writes.",
    ],
    rejection_reason: null,
    error_code: "demo_offline",
    retryable: false,
    cache_hit: false,
    usage: {
      prompt_tokens: 0,
      output_tokens: 0,
      total_tokens: 0,
      latency_ms: 0,
      attempts: 0,
      fallback_used: true,
      cache_hit: false,
    },
    generated_at: now,
  };
}
