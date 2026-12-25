import { describe, expect, it } from "vitest";

import { BUSINESS_CATEGORIES } from "./business-foundation";
import {
  buildBreakEvenSeries,
  buildCostBreakdownData,
  buildRevenueVsExpensesData,
  buildRunRateSeries,
  buildScenarioComparisonData,
  calculateCategoryMetrics,
  computeFinancialLevers,
  getCategoryFinanceProfile,
  getDefaultCategoryValues,
  listCategoryFinanceProfiles,
} from "./category-finance";
import { type FinanceInputs } from "./finance";
import { runSimulation, type SimulatorInputs } from "./simulator";

function toMatchedSimulatorInputs(fin: FinanceInputs): SimulatorInputs {
  return {
    baselinePriceP0: fin.sellingPriceP,
    sellingPriceP: fin.sellingPriceP,
    unitCostC: fin.unitCostC,
    feePct: fin.feePct,
    returnLossL: fin.returnLossL,
    fixedCostsF: fin.fixedCostsF,
    adSpendA: fin.adSpendA,
    organicVisits: fin.organicVisits,
    demandDropPct: 0,
    cpc: fin.cpc,
    cpcBounds: { min: fin.cpc, max: fin.cpc },
    conversionRate: fin.conversionRate,
    conversionRateBounds: { min: fin.conversionRate, max: fin.conversionRate },
    returnRate: fin.returnRate,
    returnRateBounds: { min: fin.returnRate, max: fin.returnRate },
    elasticityDist: { min: 1, mode: 1, max: 1 },
    seed: 42,
    runs: 200,
  };
}

describe("Phase 3 — Multi-business Finance & Simulator parity", () => {
  it("provides dedicated validated finance schemas for all 15 categories", () => {
    const profiles = listCategoryFinanceProfiles();
    expect(profiles).toHaveLength(15);
    const ids = new Set(profiles.map((p) => p.categoryId));
    for (const cat of BUSINESS_CATEGORIES) {
      expect(ids.has(cat.id)).toBe(true);
      expect(getCategoryFinanceProfile(cat.id).fields.length).toBeGreaterThanOrEqual(5);
    }
  });

  it("computes valid metrics and maintains Finance === Simulator parity across all 15 categories", () => {
    for (const cat of BUSINESS_CATEGORIES) {
      const values = getDefaultCategoryValues(cat.id);
      const res = calculateCategoryMetrics(cat.id, values);
      expect(res.ok).toBe(true);
      if (!res.ok) continue;

      const m = res.value;
      expect(Number.isFinite(m.revenue)).toBe(true);
      expect(Number.isFinite(m.netProfit)).toBe(true);
      expect(Number.isFinite(m.contributionMargin)).toBe(true);
      expect(m.grossProfit).toBeCloseTo(m.revenue - m.variableExpenses, 6);
      expect(m.monthlyCashRequirement).toBeCloseTo(m.fixedExpenses + m.variableExpenses, 6);
      expect(m.netProfit).toBeCloseTo(m.grossProfit - m.fixedExpenses, 6);
      expect(m.monthlyCashRequirement).toBeGreaterThanOrEqual(0);
      expect(m.startupInvestment).toBeGreaterThanOrEqual(0);

      // Exact mathematical parity when min = mode = max (Decision 27).
      const sim = runSimulation(toMatchedSimulatorInputs(m.financeInputs));
      expect(sim.ok).toBe(true);
      if (sim.ok) {
        expect(sim.value.p50Profit).toBeCloseTo(m.netProfit, 6);
        expect(sim.value.p10Profit).toBeCloseTo(m.netProfit, 6);
        expect(sim.value.p90Profit).toBeCloseTo(m.netProfit, 6);
      }

      // All chart series produce clean finite points.
      expect(buildRevenueVsExpensesData(m)).toHaveLength(1);
      expect(buildCostBreakdownData(m)).toHaveLength(3);
      expect(buildBreakEvenSeries(m).length).toBeGreaterThanOrEqual(6);
      expect(buildRunRateSeries(m)).toHaveLength(6);
    }
  });

  it("handles loss-making business with deterministic loss-recovery levers", () => {
    const values = {
      ...getDefaultCategoryValues("food_restaurants"),
      dailyOrders: 12,
      monthlyRent: 60000,
    };
    const res = calculateCategoryMetrics("food_restaurants", values);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.netProfit).toBeLessThan(0);

    const levers = computeFinancialLevers(res.value.financeInputs);
    expect(levers.length).toBeGreaterThan(0);
    expect(levers.every((l) => l.mode === "loss_recovery" && l.source === "deterministic")).toBe(
      true,
    );
    expect(levers.some((l) => l.deltaProfitInr > 0)).toBe(true);
  });

  it("handles profitable business with deterministic growth levers", () => {
    const values = {
      ...getDefaultCategoryValues("snacks_cafes"),
      dailyFootfall: 160,
    };
    const res = calculateCategoryMetrics("snacks_cafes", values);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.netProfit).toBeGreaterThan(0);
    expect(res.value.paybackMonths).not.toBeNull();

    const levers = computeFinancialLevers(res.value.financeInputs);
    expect(levers.length).toBeGreaterThan(0);
    expect(levers.every((l) => l.mode === "growth" && l.source === "deterministic")).toBe(true);
    expect(levers.some((l) => l.deltaProfitInr > 0)).toBe(true);
  });

  it("handles zero revenue gracefully without NaN or Infinity", () => {
    const values: Record<string, number> = {
      ...getDefaultCategoryValues("mess_tiffin"),
      subscribers: 0,
    };
    const res = calculateCategoryMetrics("mess_tiffin", values);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.revenue).toBe(0);
    expect(res.value.profitMarginPct).toBeNull();
    expect(res.value.netProfit).toBeCloseTo(-(values.staffAndRent ?? 0), 6);
  });

  it("rejects missing or invalid values with clear errors", () => {
    const bad = calculateCategoryMetrics("hotels_lodges", {
      ...getDefaultCategoryValues("hotels_lodges"),
      occupancyPct: 140,
    });
    expect(bad.ok).toBe(false);

    const missing = calculateCategoryMetrics("general_kirana", {
      avgBasket: 250,
    });
    expect(missing.ok).toBe(false);
  });

  it("handles extreme values and builds scenario comparison data", () => {
    const values = {
      ...getDefaultCategoryValues("hardware_building"),
      avgInvoice: 500000,
      monthlyInvoices: 100,
    };
    const res = calculateCategoryMetrics("hardware_building", values);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(Number.isFinite(res.value.revenue)).toBe(true);
      expect(Number.isFinite(res.value.netProfit)).toBe(true);
    }

    const bars = buildScenarioComparisonData(-12000, 18000, 52000);
    expect(bars.map((b) => b.scenario)).toEqual(["Worst (P10)", "Expected (P50)", "Best (P90)"]);
  });
});
