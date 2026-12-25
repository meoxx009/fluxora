import { getPublicEnv } from "@/lib/env";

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
  attempts: number;
  fallback_used: boolean;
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

export async function requestBusinessInsight(
  payload: AIAnalysisRequest,
  accessToken: string,
): Promise<AIAnalysisResponse> {
  const apiBase = getPublicEnv().NEXT_PUBLIC_API_URL.replace(/\/+$/, "");
  const res = await fetch(`${apiBase}/api/v1/ai/analyze`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
    cache: "no-store",
  });

  if (res.status === 429) {
    const retryAfter = res.headers.get("Retry-After");
    throw new Error(
      `AI rate limit reached (12/min).${retryAfter ? ` Try again in ${retryAfter}s.` : " Please wait a moment."}`,
    );
  }

  if (!res.ok) {
    throw new Error(`AI service returned HTTP ${res.status}.`);
  }

  return (await res.json()) as AIAnalysisResponse;
}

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
    usage: {
      prompt_tokens: 0,
      output_tokens: 0,
      total_tokens: 0,
      latency_ms: 0,
      attempts: 0,
      fallback_used: true,
    },
    generated_at: now,
  };
}
