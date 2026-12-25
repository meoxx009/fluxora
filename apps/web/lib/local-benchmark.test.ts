import { describe, expect, it } from "vitest";

import { BUSINESS_FOUNDATION } from "./business-foundation";
import {
  buildAll75Benchmarks,
  buildFiveCityComparison,
  computeLocalBusinessBenchmark,
} from "./local-benchmark";

describe("local-benchmark (15 categories x 5 MP cities = 75 combos)", () => {
  it("computes deterministic, valid benchmark scores for all 75 combos", () => {
    const all = buildAll75Benchmarks(200_000);
    expect(all).toHaveLength(
      BUSINESS_FOUNDATION.categories.length * BUSINESS_FOUNDATION.cities.length,
    );
    expect(all).toHaveLength(75);

    const seenKeys = new Set<string>();
    for (const bench of all) {
      const key = `${bench.categoryId}:${bench.cityId}`;
      expect(seenKeys.has(key)).toBe(false);
      seenKeys.add(key);

      expect(bench.fitScore).toBeGreaterThanOrEqual(0);
      expect(bench.fitScore).toBeLessThanOrEqual(100);
      expect(Number.isFinite(bench.fitScore)).toBe(true);
      expect(bench.dataCoveragePct).toBeGreaterThan(0);
      expect(bench.dataCoveragePct).toBeLessThanOrEqual(100);
      expect(["Low", "Medium", "High"]).toContain(bench.confidence);

      // Dynamic weights over active factors must sum close to 100%
      const weightSum = bench.factors.reduce((sum, f) => sum + f.effectiveWeightPct, 0);
      expect(weightSum).toBeGreaterThanOrEqual(99);
      expect(weightSum).toBeLessThanOrEqual(101);

      // Never show "Unavailable" inside active KPI cards
      for (const factor of bench.factors) {
        expect(factor.detail.toLowerCase()).not.toContain("unavailable");
        expect(factor.label.toLowerCase()).not.toContain("unavailable");
      }

      // Honest next actions are always populated
      expect(bench.recommendedNextActions.length).toBeGreaterThan(0);
    }
  });

  it("changes fitScore meaningfully when budget changes", () => {
    const lowBudget = computeLocalBusinessBenchmark({
      categoryId: "food_restaurants",
      cityId: "indore",
      budgetInr: 100_000,
    });
    const highBudget = computeLocalBusinessBenchmark({
      categoryId: "food_restaurants",
      cityId: "indore",
      budgetInr: 1_500_000,
    });
    expect(highBudget.fitScore).toBeGreaterThan(lowBudget.fitScore);
  });

  it("excludes missing supplier/external signals rather than scoring them as zero", () => {
    const withoutExternal = computeLocalBusinessBenchmark({
      categoryId: "clothing_fashion",
      cityId: "bhopal",
      budgetInr: 300_000,
      supplierCoverage: null,
      verifiedSignals: [],
    });
    expect(withoutExternal.factors.some((f) => f.key === "supplier_coverage")).toBe(false);
    expect(withoutExternal.factors.some((f) => f.key === "competition_gap")).toBe(false);
    expect(withoutExternal.missingEvidence.length).toBeGreaterThan(0);

    const withExternal = computeLocalBusinessBenchmark({
      categoryId: "clothing_fashion",
      cityId: "bhopal",
      budgetInr: 300_000,
      supplierCoverage: { cityLocalCount: 2, totalMatchedCount: 5 },
      verifiedSignals: [
        {
          key: "competition_gap",
          label: "Local Competition",
          score: 70,
          weight: 25,
          source: "SerpApi Google Maps",
        },
        {
          key: "search_interest",
          label: "Search Interest",
          score: 65,
          weight: 25,
          source: "SerpApi Google Trends",
        },
      ],
    });
    expect(withExternal.factors.some((f) => f.key === "supplier_coverage")).toBe(true);
    expect(withExternal.factors.some((f) => f.key === "competition_gap")).toBe(true);
    expect(withExternal.dataCoveragePct).toBeGreaterThan(withoutExternal.dataCoveragePct);
    expect(withExternal.confidence).toBe("High");
  });

  it("returns five-city comparisons for every canonical MP city", () => {
    const comparison = buildFiveCityComparison({
      categoryId: "snacks_cafes",
      budgetInr: 400_000,
    });
    expect(comparison).toHaveLength(5);
    const cityIds = comparison.map((c) => c.cityId).sort();
    expect(cityIds).toEqual(BUSINESS_FOUNDATION.cities.map((c) => c.id).sort());
  });
});
