export type RadarCategory = "cosmetics" | "apparel" | "food";

export type RadarSignalKey =
  | "search_interest"
  | "competition_gap"
  | "budget_fit"
  | "supplier_availability"
  | "price_headroom"
  | "social_buzz";

export type RadarSignalStatus = "live" | "cached" | "assumption" | "unavailable";
export type RadarConfidence = "high" | "medium" | "low" | "none";

export interface RadarSignalResult {
  key: RadarSignalKey;
  label: string;
  weight: number;
  status: RadarSignalStatus;
  score: number | null;
  included_in_ranking: boolean;
  fetched_at: string | null;
  stale: boolean;
  note: string;
  matched_suppliers_count: number | null;
}

export interface NicheRadarResult {
  slug: string;
  title: string;
  category: RadarCategory;
  trends_keyword: string;
  supplier_keywords: string[];
  min_viable_budget_inr: number;
  recommended_budget_inr: number;
  rationale: string;
  risks: string[];
  validation_steps: string[];
  rank: number | null;
  opportunity_score: number | null;
  confidence: RadarConfidence;
  ranking_weight_coverage_pct: number;
  signals: RadarSignalResult[];
}

export interface RadarRunResponse {
  id: string | null;
  idea_id: string | null;
  category: RadarCategory;
  budget_inr: number | null;
  city: string | null;
  comparability_note: string;
  disclaimer: string;
  trends_fetched_at: string | null;
  trends_source_status: RadarSignalStatus;
  trends_stale: boolean;
  ranking_signals: RadarSignalKey[];
  ranking_weight_coverage_pct: number;
  score_available: boolean;
  score_unavailable_reason: string | null;
  niches: NicheRadarResult[];
  empty_reason: string | null;
  created_at: string | null;
}

export const RADAR_CATEGORIES: readonly RadarCategory[] = ["cosmetics", "apparel", "food"];

export const RADAR_CATEGORY_LABELS: Record<RadarCategory, string> = {
  cosmetics: "Cosmetics (incl. perfume)",
  apparel: "Apparel",
  food: "Food",
};

export const RADAR_COMPARABILITY_NOTE =
  "Google Trends values show relative interest and are comparable only within this category — not exact demand or cross-category volume." as const;

export function inferRadarCategory(businessType: string): RadarCategory {
  const text = businessType.trim().toLowerCase();
  if (
    text.includes("apparel") ||
    text.includes("clothing") ||
    text.includes("fashion") ||
    text.includes("garment") ||
    text.includes("textile") ||
    text.includes("kurti")
  ) {
    return "apparel";
  }
  if (
    text.includes("food") ||
    text.includes("beverage") ||
    text.includes("snack") ||
    text.includes("bakery") ||
    text.includes("nutrition") ||
    text.includes("spice") ||
    text.includes("millet")
  ) {
    return "food";
  }
  return "cosmetics";
}
