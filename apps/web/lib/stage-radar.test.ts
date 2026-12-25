import { describe, expect, it } from "vitest";

import { BUSINESS_CATEGORY_IDS, MP_CITY_IDS } from "./business-foundation";
import {
  buildOngoingPerformanceSummary,
  buildSignalIntegrityList,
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
        expect(Number.isFinite(c.estimatedMonthlyProfitInr)).toBe(true);
        expect(c.validationTasks.length).toBeGreaterThan(0);
        expect(c.legalItems.length).toBeGreaterThan(0);
      }
      expect(concepts[0]?.categoryId).toBe("snacks_cafes");
    }
  });

  it("handles ongoing stage with missing data honestly and detects profit vs loss", () => {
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

    const profit = buildOngoingPerformanceSummary({
      categoryId: "snacks_cafes",
      revenue: 150000,
      expenses: 100000,
    });
    expect(profit.hasData).toBe(true);
    expect(profit.isLoss).toBe(false);
    expect(profit.profit).toBe(50000);
  });

  it("keeps unavailable signals strictly labelled 'unavailable', never 0", () => {
    const signals = buildSignalIntegrityList({
      stage: "idea",
      categoryId: "food_restaurants",
      cityId: "bhopal",
      trendsStatus: "unavailable",
      supplierCount: 0,
    });
    const comp = signals.find((s) => s.key === "competition_gap");
    const trends = signals.find((s) => s.key === "search_interest");
    expect(comp?.status).toBe("unavailable");
    expect(comp?.displayValue).toBe("Unavailable");
    expect(trends?.status).toBe("unavailable");
    expect(trends?.displayValue).toBe("Unavailable");
  });
});
