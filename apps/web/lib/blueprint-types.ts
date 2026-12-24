export interface BlueprintExplanation {
  source: "gemini" | "template_fallback";
  label: string;
  model: string | null;
  text: string;
  rejection_reason: string | null;
  generated_at: string;
}

export interface BlueprintIdeaSection {
  id: string;
  title: string;
  business_type: string;
  city: string;
  budget_inr: number;
}

export interface BlueprintFinanceSection {
  done: boolean;
  updated_at: string | null;
  inputs: Record<string, unknown> | null;
  outputs: Record<string, unknown> | null;
}

export interface BlueprintSimulationSection {
  done: boolean;
  out_of_date: boolean;
  out_of_date_note: string | null;
  latest: {
    id: string;
    name: string;
    created_at: string | null;
    result: Record<string, unknown>;
  } | null;
}

export interface BlueprintRadarSection {
  done: boolean;
  created_at: string | null;
  results: {
    category?: string;
    trends_fetched_at?: string | null;
    niches?: Array<{
      slug: string;
      title: string;
      rank: number | null;
      opportunity_score: number | null;
      confidence: string;
    }>;
  } | null;
}

export interface BlueprintLegalSection {
  done: boolean;
  rules_total: number;
  rules_done: number;
  conditions_answered: number;
  conditions_updated_at: string | null;
  note: string | null;
}

export interface BlueprintSuppliersSection {
  done: boolean;
  shortlisted_count: number;
  items: Array<{
    id: string;
    name: string;
    city: string | null;
    product: string | null;
    moq: string | null;
    price_range: string | null;
    source_link: string;
    added_on: string;
  }>;
  note: string | null;
}

export interface BlueprintPreviewData {
  idea: BlueprintIdeaSection;
  finance: BlueprintFinanceSection;
  simulation: BlueprintSimulationSection;
  radar: BlueprintRadarSection;
  legal: BlueprintLegalSection;
  suppliers: BlueprintSuppliersSection;
}

const INR_FMT = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

export function formatBlueprintInr(value: unknown): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  const rounded = Math.round(Math.abs(value));
  return value < 0 ? `−₹${INR_FMT.format(rounded)}` : `₹${INR_FMT.format(rounded)}`;
}

export function formatBlueprintPct(value: unknown): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return `${(value * 100).toFixed(1)}%`;
}

/** Decision 14: probability displayed as a whole percentage (e.g. 100%, 17%). */
export function formatBlueprintWholePct(value: unknown): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return `${Math.round(value * 100)}%`;
}
