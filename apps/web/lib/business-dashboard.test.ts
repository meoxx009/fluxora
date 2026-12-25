import { describe, expect, it } from "vitest";

import { BUSINESS_CATEGORY_IDS, MP_CITY_IDS } from "./business-foundation";
import {
  buildBusinessDashboardModel,
  buildDashboardHealth,
  buildStartupCostBreakdown,
  type DashboardSnapshotInput,
} from "./business-dashboard";
import { getDemoFinanceInputs } from "./finance-form";

function makeSnapshot(overrides: Partial<DashboardSnapshotInput> = {}): DashboardSnapshotInput {
  return {
    idea: {
      id: "idea-1",
      title: "Chief Cafe",
      businessType: "Snacks & Cafes",
      city: "Rewa",
      district: "Rewa",
      budgetInr: 500000,
      categoryId: "snacks_cafes",
      cityId: "rewa",
      businessStage: "idea",
      isSample: false,
      updatedAt: "2026-12-25T10:00:00Z",
    },
    basePath: "/app/ideas/idea-1",
    financeInputs: null,
    financeUpdatedAt: null,
    simulation: null,
    radar: { hasRun: false, nicheCount: 0 },
    legal: { rulesTotal: 0, rulesDone: 0, conditionsAnswered: 0 },
    suppliers: { shortlistedCount: 0, directoryTotal: 0, supplierIndex: [] },
    ongoingActuals: null,
    ...overrides,
  };
}

describe("business-dashboard.ts — Stage-Aware Business Overview Engine", () => {
  it("builds IDEA dashboard without historical revenue/profit/customer KPIs", () => {
    const model = buildBusinessDashboardModel(makeSnapshot());
    expect(model.header.stageLabel).toBe("IDEA");
    expect(model.kpis).toHaveLength(4);
    const labels = model.kpis.map((k) => k.label.toLowerCase());
    expect(labels.some((l) => l.includes("initial budget"))).toBe(true);
    expect(labels.some((l) => l.includes("setup cost"))).toBe(true);
    expect(labels.some((l) => l.includes("opportunity status"))).toBe(true);
    expect(labels.some((l) => l.includes("validation"))).toBe(true);
    expect(model.recentActivity).toHaveLength(1); // only idea.updatedAt exists
    expect(labels.some((l) => l.includes("historical"))).toBe(false);
    expect(labels.some((l) => l.includes("actual monthly revenue"))).toBe(false);
    expect(model.startupCostProvenance).toBe("assumption");
    expect(model.moduleStatuses.every((m) => m.status === "not_started")).toBe(true);
  });

  it("builds PLANNING dashboard with projections and detects stale simulations", () => {
    const fin = getDemoFinanceInputs();
    const model = buildBusinessDashboardModel(
      makeSnapshot({
        idea: {
          ...makeSnapshot().idea,
          businessStage: "planning",
        },
        financeInputs: fin,
        financeUpdatedAt: "2026-12-25T12:00:00Z",
        simulation: {
          id: "sim-1",
          name: "Base case",
          createdAt: "2026-12-25T10:00:00Z",
          p10: -15000,
          p50: 5000,
          p90: 25000,
          probProfitPositive: 0.62,
        },
        legal: { rulesTotal: 4, rulesDone: 2, conditionsAnswered: 3 },
        suppliers: { shortlistedCount: 1, directoryTotal: 5, supplierIndex: [] },
      }),
    );

    expect(model.header.stageLabel).toBe("PLANNING");
    expect(model.simulationOutOfDate).toBe(true);
    expect(model.moduleStatuses.find((m) => m.slug === "simulator")?.status).toBe(
      "needs_attention",
    );
    expect(model.moduleStatuses.find((m) => m.slug === "legal")?.status).toBe("in_progress");
    expect(model.moduleStatuses.find((m) => m.slug === "suppliers")?.status).toBe("completed");
    expect(model.charts.scenarioComparison).toHaveLength(3);
    expect(model.recommendedActions.some((a) => a.title.includes("Re-run"))).toBe(true);
  });

  it("evaluates ONGOING health honestly across profitable, break-even, loss, zero revenue, and missing data", () => {
    expect(buildDashboardHealth(null).status).toBe("insufficient_data");
    expect(buildDashboardHealth({ monthlyRevenue: 0, monthlyExpenses: 0 }).status).toBe(
      "break_even",
    );
    expect(buildDashboardHealth({ monthlyRevenue: 0, monthlyExpenses: 40000 }).status).toBe(
      "loss_making",
    );
    expect(buildDashboardHealth({ monthlyRevenue: 120000, monthlyExpenses: 120000 }).status).toBe(
      "break_even",
    );
    const prof = buildDashboardHealth({ monthlyRevenue: 150000, monthlyExpenses: 100000 });
    expect(prof.status).toBe("profitable");
    expect(prof.netProfit).toBe(50000);
    expect(prof.marginPct).toBeCloseTo(33.33, 1);

    const lossModel = buildBusinessDashboardModel(
      makeSnapshot({
        idea: { ...makeSnapshot().idea, businessStage: "ongoing" },
        ongoingActuals: {
          monthlyRevenue: 80000,
          monthlyExpenses: 110000,
          activeCustomers: 45,
          history: [{ period: "2026-12", revenue: 80000, expenses: 110000, profit: -30000 }],
        },
      }),
    );
    expect(lossModel.health.status).toBe("loss_making");
    expect(lossModel.charts.hasHistoricalTrend).toBe(false);
    expect(lossModel.kpis[3]?.value).toBe("45 customers");
    expect(lossModel.recommendedActions[0]?.id).toBe("recover-loss-ongoing");
  });

  it("enables historical trend chart ONLY when >= 2 real saved periods exist", () => {
    const model = buildBusinessDashboardModel(
      makeSnapshot({
        idea: { ...makeSnapshot().idea, businessStage: "ongoing" },
        ongoingActuals: {
          monthlyRevenue: 140000,
          monthlyExpenses: 100000,
          history: [
            { period: "2026-11", revenue: 120000, expenses: 95000, profit: 25000 },
            { period: "2026-12", revenue: 140000, expenses: 100000, profit: 40000 },
          ],
        },
      }),
    );
    expect(model.charts.hasHistoricalTrend).toBe(true);
    expect(model.charts.historicalSeries).toHaveLength(2);
  });

  it("deduplicates recommended actions, isolates business contexts, and covers all 15 categories & 5 cities", () => {
    for (const categoryId of BUSINESS_CATEGORY_IDS) {
      const startup = buildStartupCostBreakdown(null, categoryId);
      expect(startup.provenance).toBe("assumption");
      expect(startup.total).toBeGreaterThanOrEqual(0);
    }

    for (const cityId of MP_CITY_IDS) {
      const model = buildBusinessDashboardModel(
        makeSnapshot({
          basePath: `/app/ideas/idea-${cityId}`,
          idea: {
            ...makeSnapshot().idea,
            id: `idea-${cityId}`,
            title: `Venture ${cityId}`,
            cityId,
            city: cityId,
          },
        }),
      );
      expect(model.header.id).toBe(`idea-${cityId}`);
      expect(model.recommendedActions.length).toBeGreaterThanOrEqual(3);
      expect(model.recommendedActions.length).toBeLessThanOrEqual(5);
      const ids = model.recommendedActions.map((a) => a.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(
        model.recommendedActions.every((a) => a.href.startsWith(`/app/ideas/idea-${cityId}/`)),
      ).toBe(true);
    }
  });
});
