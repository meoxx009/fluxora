/**
 * Deterministic Local Business Intelligence Benchmark (15 categories x 5 MP cities = 75 combos).
 *
 * Strictly reuses canonical taxonomy (`business-foundation.ts`) and single-source finance math
 * (`category-finance.ts` -> `calculateFinance()`). ZERO duplicated financial formulas.
 *
 * Measures SETUP SUITABILITY (budget, unit economics, supplier access, verified signals) —
 * NEVER claims to represent market size, competitor counts, or guaranteed demand.
 */

import {
  BUSINESS_FOUNDATION,
  getCategoryById,
  getCityById,
  type BusinessCategoryId,
  type MpCityId,
} from "./business-foundation";
import { calculateCategoryMetrics, getDefaultCategoryValues } from "./category-finance";

export const BENCHMARK_DATASET_VERSION = "v1.0-canonical-75";

export type BenchmarkConfidence = "Low" | "Medium" | "High";

export interface SupplierCoverageInput {
  cityLocalCount: number;
  totalMatchedCount: number;
}

export interface VerifiedSignalInput {
  key: string;
  label: string;
  score: number;
  weight: number;
  source: string;
}

export interface BenchmarkFactor {
  key: string;
  label: string;
  score: number;
  baseWeight: number;
  effectiveWeightPct: number;
  detail: string;
  source: string;
}

export interface LocalBusinessBenchmarkResult {
  categoryId: BusinessCategoryId;
  categoryName: string;
  cityId: MpCityId;
  cityName: string;
  state: string;
  datasetVersion: string;
  /** 0-100 setup suitability score (NOT market size or demand). */
  fitScore: number;
  confidence: BenchmarkConfidence;
  dataCoveragePct: number;
  startupInvestmentInr: number;
  contributionMarginInr: number;
  breakEvenOrders: number | null;
  monthlyProfitEstimateInr: number;
  budgetFeasible: boolean;
  supplierLocalCount: number;
  supplierTotalCount: number;
  factors: BenchmarkFactor[];
  positiveFactors: string[];
  negativeFactors: string[];
  missingEvidence: string[];
  recommendedNextActions: string[];
}

export interface FiveCityComparisonRow {
  cityId: MpCityId;
  cityName: string;
  fitScore: number;
  confidence: BenchmarkConfidence;
  supplierLocalCount: number;
  supplierTotalCount: number;
  budgetFeasible: boolean;
}

function clamp100(n: number): number {
  return Math.round(Math.max(0, Math.min(100, n)));
}

/**
 * Compute deterministic Local Business Fit Score (0-100) for one canonical category + MP city.
 * Missing external signals are NEVER scored as 0 — weights normalize strictly over valid inputs.
 */
export function computeLocalBusinessBenchmark(params: {
  categoryId: BusinessCategoryId;
  cityId: MpCityId;
  budgetInr: number;
  supplierCoverage?: SupplierCoverageInput | null;
  verifiedSignals?: readonly VerifiedSignalInput[];
}): LocalBusinessBenchmarkResult {
  const cat = getCategoryById(params.categoryId);
  const city = getCityById(params.cityId);
  if (!cat) throw new Error(`Unknown categoryId: ${params.categoryId}`);
  if (!city) throw new Error(`Unknown cityId: ${params.cityId}`);

  const budget =
    Number.isFinite(params.budgetInr) && params.budgetInr > 0 ? params.budgetInr : 200000;
  const defaults = getDefaultCategoryValues(cat.id);
  const metricsRes = calculateCategoryMetrics(cat.id, defaults);
  if (!metricsRes.ok) {
    throw new Error(`Invalid default category profile for ${cat.id}: ${metricsRes.error}`);
  }
  const metrics = metricsRes.value;

  const rawFactors: Array<Omit<BenchmarkFactor, "effectiveWeightPct">> = [];
  const missingEvidence: string[] = [];

  // 1. Budget suitability (baseWeight 30) — user budget vs category default startup cost
  const startup = Math.max(1, metrics.startupInvestment);
  const budgetRatio = budget / startup;
  const budgetScore =
    budgetRatio >= 1.25
      ? clamp100(92 + Math.min(8, (budgetRatio - 1.25) * 10))
      : budgetRatio >= 1
        ? clamp100(78 + (budgetRatio - 1) * 56)
        : clamp100(budgetRatio * 74);
  rawFactors.push({
    key: "budget_suitability",
    label: "Budget Suitability",
    score: budgetScore,
    baseWeight: 30,
    detail: `Budget ₹${Math.round(budget).toLocaleString("en-IN")} vs baseline setup ₹${Math.round(startup).toLocaleString("en-IN")}.`,
    source: "Category default profile (editable in Finance Planner)",
  });

  // 2. Unit economics feasibility (baseWeight 30) — from single-source category-finance.ts
  const cm = metrics.contributionMargin;
  const be = metrics.breakEvenOrders;
  const monthlyProfit = metrics.netProfit;
  let econScore = 30;
  if (cm > 0 && be !== null && monthlyProfit > 0) {
    econScore = clamp100(78 + Math.min(18, (monthlyProfit / Math.max(1, metrics.revenue)) * 60));
  } else if (cm > 0 && be !== null) {
    econScore = clamp100(55 + Math.min(15, (cm / Math.max(1, startup / 100)) * 8));
  } else if (cm > 0) {
    econScore = 45;
  } else {
    econScore = 20;
  }
  rawFactors.push({
    key: "financial_feasibility",
    label: "Financial Feasibility",
    score: econScore,
    baseWeight: 30,
    detail:
      cm > 0
        ? `Baseline CM ₹${Math.round(cm).toLocaleString("en-IN")}/unit · Break-even ${be ?? "—"} orders.`
        : "Baseline contribution margin is non-positive — adjust price or unit cost.",
    source: "FLUXORA category-finance.ts (assumption baseline)",
  });

  // 3. Supplier coverage & keyword relevance (baseWeight 20) — real public.suppliers only
  const localCount = params.supplierCoverage?.cityLocalCount ?? 0;
  const totalCount = params.supplierCoverage?.totalMatchedCount ?? 0;
  if (params.supplierCoverage && totalCount > 0) {
    const supScore = clamp100(Math.min(1, totalCount / 5) * 65 + Math.min(1, localCount / 2) * 35);
    rawFactors.push({
      key: "supplier_coverage",
      label: "Supplier Coverage",
      score: supScore,
      baseWeight: 20,
      detail: `${localCount} in ${city.name} · ${totalCount} total matched ${cat.name} keywords.`,
      source: "FLUXORA public.suppliers (curated)",
    });
  } else {
    missingEvidence.push(`No curated supplier matches yet for ${cat.name} in ${city.name}.`);
  }

  // 4. Verified external market signals (if connected & valid)
  const validExt = (params.verifiedSignals ?? []).filter(
    (s) => Number.isFinite(s.score) && s.weight > 0,
  );
  for (const sig of validExt) {
    rawFactors.push({
      key: sig.key,
      label: sig.label,
      score: clamp100(sig.score),
      baseWeight: sig.weight,
      detail: `Verified signal (${sig.source}).`,
      source: sig.source,
    });
  }

  if (!validExt.some((s) => s.key === "search_interest")) {
    missingEvidence.push("Live Google Trends search interest not refreshed yet.");
  }
  if (!validExt.some((s) => s.key === "competition_gap")) {
    missingEvidence.push(`Local Google Maps competition listings for ${city.name} not cached yet.`);
  }
  missingEvidence.push("City-level TAM/SAM/SOM revenue dataset not loaded.");
  missingEvidence.push("City-level competitor retail price list not connected.");

  const totalEffectiveWeight = rawFactors.reduce((acc, f) => acc + f.baseWeight, 0);
  const factors: BenchmarkFactor[] = rawFactors.map((f) => ({
    ...f,
    effectiveWeightPct:
      totalEffectiveWeight > 0 ? Math.round((f.baseWeight / totalEffectiveWeight) * 100) : 0,
  }));

  const fitScore =
    totalEffectiveWeight > 0
      ? clamp100(
          rawFactors.reduce((acc, f) => acc + f.score * f.baseWeight, 0) / totalEffectiveWeight,
        )
      : 0;

  // Honest confidence based on real external + supplier evidence weight (out of 100)
  const maxPossibleWeight = 100;
  const externalWeight =
    (params.supplierCoverage && totalCount > 0 ? 20 : 0) +
    validExt.reduce((acc, s) => acc + s.weight, 0);
  const dataCoveragePct = Math.min(
    100,
    Math.round(((60 * 0.4 + externalWeight) / maxPossibleWeight) * 100),
  );

  const confidence: BenchmarkConfidence =
    externalWeight >= 45 && validExt.length >= 2 ? "High" : externalWeight >= 20 ? "Medium" : "Low";

  const positiveFactors: string[] = [];
  const negativeFactors: string[] = [];
  for (const f of factors) {
    if (f.score >= 70) positiveFactors.push(`${f.label}: ${f.detail}`);
    else if (f.score < 50) negativeFactors.push(`${f.label}: ${f.detail}`);
  }
  if (localCount > 0 && !positiveFactors.some((p) => p.startsWith("Supplier"))) {
    positiveFactors.push(`${localCount} local supplier option(s) already listed in ${city.name}.`);
  }
  if (localCount === 0) {
    negativeFactors.push(`No curated supplier currently listed inside ${city.name} itself.`);
  }

  const recommendedNextActions: string[] = [];
  if (budgetRatio < 1) {
    recommendedNextActions.push(
      "Trim opening inventory or phased launch scope in Finance Planner.",
    );
  }
  if (localCount === 0) {
    recommendedNextActions.push(
      "Check nearby MP city suppliers in the Suppliers shortlist module.",
    );
  }
  if (validExt.length < 2) {
    recommendedNextActions.push(
      "Sign in and refresh live signals to add Google Trends and Maps listings.",
    );
  }
  recommendedNextActions.push("Review category-specific registrations in Legal & Compliance.");

  return {
    categoryId: cat.id,
    categoryName: cat.name,
    cityId: city.id,
    cityName: city.name,
    state: city.state,
    datasetVersion: BENCHMARK_DATASET_VERSION,
    fitScore,
    confidence,
    dataCoveragePct,
    startupInvestmentInr: Math.round(startup),
    contributionMarginInr: Math.round(cm),
    breakEvenOrders: be,
    monthlyProfitEstimateInr: Math.round(monthlyProfit),
    budgetFeasible: budgetRatio >= 1,
    supplierLocalCount: localCount,
    supplierTotalCount: totalCount,
    factors,
    positiveFactors,
    negativeFactors,
    missingEvidence,
    recommendedNextActions,
  };
}

/** Generate comparison rows for all 5 Madhya Pradesh cities for one selected category. */
export function buildFiveCityComparison(params: {
  categoryId: BusinessCategoryId;
  budgetInr: number;
  supplierCoverageByCity?: Partial<Record<MpCityId, SupplierCoverageInput>>;
  verifiedSignalsByCity?: Partial<Record<MpCityId, readonly VerifiedSignalInput[]>>;
}): FiveCityComparisonRow[] {
  return BUSINESS_FOUNDATION.cities.map((city) => {
    const res = computeLocalBusinessBenchmark({
      categoryId: params.categoryId,
      cityId: city.id,
      budgetInr: params.budgetInr,
      supplierCoverage: params.supplierCoverageByCity?.[city.id] ?? null,
      verifiedSignals: params.verifiedSignalsByCity?.[city.id] ?? [],
    });
    return {
      cityId: city.id,
      cityName: city.name,
      fitScore: res.fitScore,
      confidence: res.confidence,
      supplierLocalCount: res.supplierLocalCount,
      supplierTotalCount: res.supplierTotalCount,
      budgetFeasible: res.budgetFeasible,
    };
  });
}

/** Produce all 75 category-city benchmark entries (for validation & audit coverage tests). */
export function buildAll75Benchmarks(budgetInr = 250000): LocalBusinessBenchmarkResult[] {
  const results: LocalBusinessBenchmarkResult[] = [];
  for (const cat of BUSINESS_FOUNDATION.categories) {
    for (const city of BUSINESS_FOUNDATION.cities) {
      results.push(
        computeLocalBusinessBenchmark({
          categoryId: cat.id,
          cityId: city.id,
          budgetInr,
        }),
      );
    }
  }
  return results;
}
