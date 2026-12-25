import { describe, expect, it } from "vitest";

import { BUSINESS_CATEGORY_IDS, MP_CITY_IDS } from "./business-foundation";
import {
  buildOngoingPerformanceSummary,
  buildSignalIntegrityList,
  buildStageCategorySnapshot,
  countMatchingSuppliers,
  discoverBusinessIdeas,
} from "./stage-radar";

describe("Stage-aware Radar & Idea Discovery Engine", () => {
  it("generates 3-5 grounded concepts across all five MP cities without fake market demand", () => {
    for (const cityId of MP_CITY_IDS) {
      const concepts = discoverBusinessIdeas(
        {
          cityId,
          budgetInr: 250000,
          interestCategoryIds: ["snacks_cafes", "mess_tiffin"],
          experience: "cafe",
          commitment: "full_time",
          riskTolerance: "medium",
        },
        5,
      );
      expect(concepts.length).toBeGreaterThanOrEqual(3);
      expect(concepts.length).toBeLessThanOrEqual(5);
      for (const c of concepts) {
        expect(BUSINESS_CATEGORY_IDS).toContain(c.categoryId);
        expect(c.provenance).toBe("assumption");
        expect(Number.isFinite(c.estimatedStartupInr)).toBe(true);
        expect(Number.isFinite(c.sampleSellingPriceInr)).toBe(true);
        expect(Number.isFinite(c.estimatedMonthlyRevenueInr)).toBe(true);
        expect(Number.isFinite(c.estimatedMonthlyProfitInr)).toBe(true);
        expect(c.possibleOfferings.length).toBeGreaterThan(0);
        expect(c.supplierKeywords.length).toBeGreaterThan(0);
        expect(c.risks.length).toBeGreaterThan(0);
        expect(c.validationTasks.length).toBeGreaterThan(0);
        expect(c.nextSteps.length).toBeGreaterThan(0);
        expect(c.legalItems.length).toBeGreaterThan(0);
      }
      expect(concepts[0]?.categoryId).toBe("snacks_cafes");
    }
  });

  it("builds deterministic IDEA/PLANNING snapshots for all 15 categories and 5 cities", () => {
    for (const categoryId of BUSINESS_CATEGORY_IDS) {
      const snap = buildStageCategorySnapshot({
        categoryId,
        cityId: "bhopal",
        budgetInr: 200000,
      });
      expect(snap.categoryId).toBe(categoryId);
      expect(snap.provenance).toBe("assumption");
      expect(snap.startupInvestmentInr).toBeGreaterThanOrEqual(0);
      expect(snap.possibleOfferings.length).toBeGreaterThan(0);
      expect(snap.risks.length).toBeGreaterThan(0);
      expect(["fits_budget", "stretch", "above_budget"]).toContain(snap.budgetFit);
    }

    const withOverride = buildStageCategorySnapshot({
      categoryId: "snacks_cafes",
      cityId: "indore",
      budgetInr: 500000,
      expectedMonthlyCostOverrideInr: 42000,
    });
    expect(withOverride.monthlyFixedCostsInr).toBe(42000);
    expect(withOverride.cityName).toBe("Indore");
  });

  it("handles ongoing stage with missing data honestly and returns profit vs loss levers", () => {
    const missing = buildOngoingPerformanceSummary({
      categoryId: "food_restaurants",
      revenue: null,
      expenses: null,
    });
    expect(missing.hasData).toBe(false);
    expect(missing.revenue).toBeNull();
    expect(missing.missingNote).toContain("actual monthly revenue");

    const loss = buildOngoingPerformanceSummary({
      categoryId: "food_restaurants",
      revenue: 80000,
      expenses: 110000,
    });
    expect(loss.hasData).toBe(true);
    expect(loss.isLoss).toBe(true);
    expect(loss.profit).toBe(-30000);
    expect(loss.levers.length).toBeGreaterThan(0);

    const profit = buildOngoingPerformanceSummary({
      categoryId: "snacks_cafes",
      revenue: 150000,
      expenses: 100000,
    });
    expect(profit.hasData).toBe(true);
    expect(profit.isLoss).toBe(false);
    expect(profit.profit).toBe(50000);
    expect(profit.levers.length).toBeGreaterThan(0);
  });

  it("counts matching local suppliers by city and keyword and keeps unavailable signals honest", () => {
    const sampleSuppliers = [
      { city: "Bhopal", category: "food", product: "Coffee beans & cafe cups" },
      { city: "Indore", category: "apparel", product: "Cotton kurtis wholesale" },
    ];
    expect(countMatchingSuppliers(sampleSuppliers, "snacks_cafes", "bhopal")).toBe(1);
    expect(countMatchingSuppliers(sampleSuppliers, "snacks_cafes", "rewa")).toBe(0);

    const signals = buildSignalIntegrityList({
      stage: "idea",
      categoryId: "food_restaurants",
      cityId: "bhopal",
      trendsStatus: "unavailable",
      supplierCount: 0,
    });
    const comp = signals.find((s) => s.key === "competition_gap");
    const trends = signals.find((s) => s.key === "search_interest");
    const sup = signals.find((s) => s.key === "suppliers");
    expect(comp?.status).toBe("unavailable");
    expect(comp?.displayValue).toBe("Unavailable");
    expect(trends?.status).toBe("unavailable");
    expect(trends?.displayValue).toBe("Unavailable");
    expect(sup?.status).toBe("unavailable");

    const loaded = buildSignalIntegrityList({
      stage: "planning",
      categoryId: "snacks_cafes",
      cityId: "bhopal",
      supplierCount: 1,
    });
    expect(loaded.find((s) => s.key === "suppliers")?.status).toBe("cached");
  });
});
