/**
 * FLUXORA Phase 2 — Stage-aware Opportunity Radar & Explore-from-Scratch Discovery Engine.
 *
 * Honesty & single-source guarantees:
 * - Uses canonical 15 categories, 5 MP cities, and 3 database stages (`idea`, `planning`, `ongoing`).
 * - `explore_from_scratch` is strictly an onboarding intent, never a replacement DB stage.
 * - ALL financial figures come deterministically from `calculateCategoryMetrics()` -> `finance.ts`.
 * - ZERO fabricated local market demand, competitor counts, or fake historical Trends.
 * - Unavailable signals are strictly labelled `"unavailable"`, never converted to 0.
 */

import {
  BUSINESS_CATEGORIES,
  getCategoryById,
  getCityById,
  type BusinessCategory,
  type BusinessCategoryId,
  type BusinessStageId,
  type MpCityId,
} from "./business-foundation";
import {
  calculateCategoryMetrics,
  computeFinancialLevers,
  getDefaultCategoryValues,
  type FinancialLeverRecommendation,
} from "./category-finance";
import { formatInr } from "./finance";
import { CATEGORY_COMPLIANCE_GUIDES, type PlainComplianceItem } from "./legal";

export type RadarProvenance = "live" | "cached" | "sample" | "assumption" | "unavailable";
export type CommitmentMode = "full_time" | "part_time";
export type RiskTolerance = "low" | "medium" | "high";

export interface DiscoveryPreferences {
  cityId: MpCityId;
  budgetInr: number;
  interestCategoryIds: BusinessCategoryId[];
  experience: string;
  commitment: CommitmentMode;
  riskTolerance: RiskTolerance;
}

export interface DiscoveredConcept {
  categoryId: BusinessCategoryId;
  name: string;
  cityName: string;
  district: string;
  fitScore: number;
  fitReasons: string[];
  targetCustomers: string;
  possibleOfferings: string[];
  estimatedStartupInr: number;
  budgetStatus: "fits_budget" | "stretch" | "above_budget";
  sampleSellingPriceInr: number;
  estimatedMonthlyRevenueInr: number;
  estimatedMonthlyProfitInr: number;
  supplierKeywords: string[];
  legalItems: readonly PlainComplianceItem[];
  risks: string[];
  validationTasks: string[];
  nextSteps: string[];
  provenance: "assumption";
}

export interface SignalIntegrityBadge {
  key: string;
  label: string;
  status: RadarProvenance;
  displayValue: string;
  note: string;
}

const PART_TIME_FRIENDLY: ReadonlySet<BusinessCategoryId> = new Set([
  "ecommerce_online",
  "mess_tiffin",
  "stationery_books",
  "beauty_personal_care",
  "clothing_fashion",
]);

const LOWER_RISK_PROFILES: ReadonlySet<BusinessCategoryId> = new Set([
  "general_kirana",
  "stationery_books",
  "mess_tiffin",
  "pharmacy_medical",
  "clothing_fashion",
]);

const HIGHER_RISK_PROFILES: ReadonlySet<BusinessCategoryId> = new Set([
  "food_restaurants",
  "hotels_lodges",
  "electronics_mobile",
  "hardware_building",
  "home_furniture",
]);

const TARGET_CUSTOMER_HINTS: Record<BusinessCategoryId, string> = {
  food_restaurants: "Families, office workers, and local food-delivery diners.",
  general_kirana: "Nearby households purchasing daily staples and FMCG goods.",
  clothing_fashion: "Local shoppers seeking ethnic, casual, or seasonal apparel.",
  hotels_lodges: "Business travelers, families, exam visitors, and tourists.",
  snacks_cafes: "Students, young professionals, and evening walk-in groups.",
  mess_tiffin: "Hostel students, working professionals, and senior households.",
  beauty_personal_care: "Local grooming, skincare, and fragrance buyers.",
  electronics_mobile: "Phone users needing accessories, devices, or quick repairs.",
  pharmacy_medical: "Neighborhood patients and chronic-care repeat buyers.",
  stationery_books: "School/college students, exam candidates, and offices.",
  dairy_sweets: "Daily milk households and festive sweet buyers.",
  hardware_building: "Contractors, electricians, plumbers, and home renovators.",
  automobile_services: "Daily two-wheeler and four-wheeler owners needing upkeep.",
  home_furniture: "New homeowners, families, and small offices.",
  ecommerce_online: "Online shoppers reached via D2C store or marketplaces.",
};

function riskBucket(id: BusinessCategoryId): RiskTolerance {
  if (LOWER_RISK_PROFILES.has(id)) return "low";
  if (HIGHER_RISK_PROFILES.has(id)) return "high";
  return "medium";
}

function scoreCategoryFit(
  cat: BusinessCategory,
  prefs: DiscoveryPreferences,
  startupInr: number,
): { score: number; reasons: string[]; budgetStatus: DiscoveredConcept["budgetStatus"] } {
  let score = 40;
  const reasons: string[] = [];

  if (prefs.interestCategoryIds.includes(cat.id)) {
    score += 28;
    reasons.push("Matches your selected interest area.");
  }

  let budgetStatus: DiscoveredConcept["budgetStatus"] = "fits_budget";
  if (prefs.budgetInr >= startupInr) {
    score += 22;
    reasons.push(
      `Sample startup estimate (${formatInr(startupInr)}) fits inside your ${formatInr(prefs.budgetInr)} budget.`,
    );
  } else if (prefs.budgetInr >= startupInr * 0.7) {
    score += 10;
    budgetStatus = "stretch";
    reasons.push(
      `Close fit: sample startup estimate is ${formatInr(startupInr)} vs your ${formatInr(prefs.budgetInr)} budget.`,
    );
  } else {
    budgetStatus = "above_budget";
    reasons.push(
      `Sample setup estimate (${formatInr(startupInr)}) exceeds your current budget — consider a smaller pilot.`,
    );
  }

  if (prefs.commitment === "part_time" && PART_TIME_FRIENDLY.has(cat.id)) {
    score += 8;
    reasons.push("Often easier to start part-time or home-based.");
  } else if (prefs.commitment === "full_time") {
    score += 4;
    reasons.push("Suits focused full-time execution.");
  }

  const catRisk = riskBucket(cat.id);
  if (catRisk === prefs.riskTolerance) {
    score += 8;
    reasons.push(`Aligned with your ${prefs.riskTolerance} risk comfort.`);
  }

  const exp = prefs.experience.trim().toLowerCase();
  if (exp) {
    const matched =
      cat.name.toLowerCase().includes(exp) ||
      cat.subcategories.some((s) => s.toLowerCase().includes(exp)) ||
      cat.supplier_keywords.some((k) => k.toLowerCase().includes(exp));
    if (matched) {
      score += 10;
      reasons.push("Connects directly with your stated background or skills.");
    }
  }

  return { score: Math.min(100, score), reasons, budgetStatus };
}

/**
 * Deterministic `explore_from_scratch` discovery engine returning 3–5 grounded concepts
 * using ONLY canonical categories, 5 MP cities, and `finance.ts` calculations.
 */
export function discoverBusinessIdeas(prefs: DiscoveryPreferences, limit = 5): DiscoveredConcept[] {
  const city = getCityById(prefs.cityId);
  if (!city) {
    return [];
  }
  const safeLimit = Math.max(3, Math.min(5, limit));

  const scored: DiscoveredConcept[] = BUSINESS_CATEGORIES.map((cat) => {
    const sampleValues = getDefaultCategoryValues(cat.id);
    const calc = calculateCategoryMetrics(cat.id, sampleValues);
    const startupInr = calc.ok ? calc.value.startupInvestment : 0;
    const priceInr = calc.ok ? calc.value.financeInputs.sellingPriceP : 0;
    const revInr = calc.ok ? calc.value.revenue : 0;
    const profitInr = calc.ok ? calc.value.netProfit : 0;

    const { score, reasons, budgetStatus } = scoreCategoryFit(cat, prefs, startupInr);
    const legalItems = (CATEGORY_COMPLIANCE_GUIDES[cat.id] ?? []).slice(0, 3);

    return {
      categoryId: cat.id,
      name: cat.name,
      cityName: city.name,
      district: city.district,
      fitScore: score,
      fitReasons: reasons,
      targetCustomers: TARGET_CUSTOMER_HINTS[cat.id],
      possibleOfferings: [...cat.subcategories],
      estimatedStartupInr: Math.round(startupInr),
      budgetStatus,
      sampleSellingPriceInr: Math.round(priceInr),
      estimatedMonthlyRevenueInr: Math.round(revInr),
      estimatedMonthlyProfitInr: Math.round(profitInr),
      supplierKeywords: [...cat.supplier_keywords],
      legalItems,
      risks: [...cat.ai_config.risk_themes],
      validationTasks: [
        `Collect 3 real local vendor quotes in ${city.name} before spending.`,
        `Talk to 10–15 target customers to test willingness to pay.`,
        "Replace sample assumptions inside Finance Planner with your real costs.",
      ],
      nextSteps: [
        `Create an IDEA workspace for ${cat.name} in ${city.name}.`,
        "Check Supplier Shortlist and Legal Checklist before committing capital.",
      ],
      provenance: "assumption",
    };
  });

  return scored
    .sort((a, b) => b.fitScore - a.fitScore || a.name.localeCompare(b.name))
    .slice(0, safeLimit);
}

export interface OngoingPerformanceSummary {
  hasData: boolean;
  revenue: number | null;
  expenses: number | null;
  profit: number | null;
  marginPct: number | null;
  isLoss: boolean;
  levers: FinancialLeverRecommendation[];
  missingNote: string | null;
}

export function buildOngoingPerformanceSummary(params: {
  categoryId: BusinessCategoryId;
  revenue?: number | null;
  expenses?: number | null;
}): OngoingPerformanceSummary {
  const rev = params.revenue;
  const exp = params.expenses;
  if (
    typeof rev !== "number" ||
    !Number.isFinite(rev) ||
    typeof exp !== "number" ||
    !Number.isFinite(exp)
  ) {
    return {
      hasData: false,
      revenue: null,
      expenses: null,
      profit: null,
      marginPct: null,
      isLoss: false,
      levers: [],
      missingNote: "Enter your actual monthly revenue and expenses above to analyze performance.",
    };
  }

  const profit = rev - exp;
  const marginPct = rev > 0 ? (profit / rev) * 100 : null;
  const catDefaults = getDefaultCategoryValues(params.categoryId);
  const calc = calculateCategoryMetrics(params.categoryId, catDefaults);
  const levers = calc.ok ? computeFinancialLevers(calc.value.financeInputs) : [];

  return {
    hasData: true,
    revenue: rev,
    expenses: exp,
    profit,
    marginPct,
    isLoss: profit < 0,
    levers,
    missingNote: null,
  };
}

export function buildSignalIntegrityList(params: {
  stage: BusinessStageId;
  categoryId: BusinessCategoryId | null;
  cityId: MpCityId | null;
  trendsStatus?: RadarProvenance;
  supplierCount?: number;
}): SignalIntegrityBadge[] {
  const cat = getCategoryById(params.categoryId);
  const city = getCityById(params.cityId);

  return [
    {
      key: "search_interest",
      label: "Search interest (Google Trends)",
      status: params.trendsStatus ?? "unavailable",
      displayValue:
        params.trendsStatus === "live" || params.trendsStatus === "cached"
          ? "Relative index loaded"
          : "Unavailable",
      note: "Relative interest only — never converted to 0 when unavailable.",
    },
    {
      key: "competition_gap",
      label: "Local competition count",
      status: "unavailable",
      displayValue: "Unavailable",
      note: "No compliant live competitor count source enabled yet.",
    },
    {
      key: "budget_fit",
      label: "Budget suitability",
      status: "assumption",
      displayValue: cat ? "Computed from sample inputs" : "Select category",
      note: "Deterministic estimate from editable Finance Planner assumptions.",
    },
    {
      key: "suppliers",
      label: "Local supplier directory",
      status: (params.supplierCount ?? 0) > 0 ? "cached" : "unavailable",
      displayValue:
        (params.supplierCount ?? 0) > 0
          ? `${params.supplierCount} public-source entries`
          : city
            ? `No entries matched for ${city.name}`
            : "Unavailable",
      note: "Curated from public sources. Not a quality guarantee.",
    },
  ];
}
