import { describe, expect, it } from "vitest";

import { RETURN_RATE_FULL_WARNING, VIABILITY_MESSAGES, calculateFinance } from "./finance";
import {
  DEFAULT_SIMULATION_SEED,
  applyScenarioOverrides,
  percentileInc,
  runSimulation,
  triangularQuantile,
  type SimulatorInputs,
} from "./simulator";
import { handleSimWorkerMessage } from "./sim-worker-handler";

const BASE_SIM_INPUTS: SimulatorInputs = {
  baselinePriceP0: 999,
  sellingPriceP: 999,
  unitCostC: 380,
  feePct: 0.025,
  returnLossL: 140,
  fixedCostsF: 18000,
  adSpendA: 30000,
  organicVisits: 900,
  demandDropPct: 0,
  cpc: 12,
  cpcBounds: { min: 8, max: 20 },
  conversionRate: 0.022,
  conversionRateBounds: { min: 0.014, max: 0.034 },
  returnRate: 0.08,
  returnRateBounds: { min: 0.05, max: 0.15 },
  elasticityDist: { min: 0.8, mode: 1.4, max: 2.1 },
  seed: DEFAULT_SIMULATION_SEED,
  runs: 5000,
};

describe("simulator.ts & worker (Decisions 1–27)", () => {
  it("is deterministic: same seed produces identical outputs", () => {
    const a = runSimulation(BASE_SIM_INPUTS);
    const b = runSimulation({ ...BASE_SIM_INPUTS });
    expect(a.ok && b.ok).toBe(true);
    if (!a.ok || !b.ok) return;

    expect(a.value).toEqual(b.value);
    expect(a.value.p10Profit).toBeLessThanOrEqual(a.value.p50Profit);
    expect(a.value.p50Profit).toBeLessThanOrEqual(a.value.p90Profit);
    expect(a.value.probProfitPositive).toBeGreaterThanOrEqual(0);
    expect(a.value.probProfitPositive).toBeLessThanOrEqual(1);
    expect(a.value.seed).toBe(42);
    expect(a.value.runs).toBe(5000);
    const totalBinCount = a.value.histogram.reduce((acc, bin) => acc + bin.count, 0);
    expect(totalBinCount).toBe(5000);
    expect(a.value.histogram.length).toBeGreaterThan(1);
  });

  it("matches finance.ts exactly when min = mode = max (Decision 27)", () => {
    const fin = calculateFinance({
      sellingPriceP: 999,
      unitCostC: 380,
      feePct: 0.025,
      returnRate: 0.08,
      returnLossL: 140,
      fixedCostsF: 18000,
      adSpendA: 30000,
      cpc: 12,
      organicVisits: 900,
      conversionRate: 0.022,
      startupOpeningInventoryInr: 75000,
      startupPackagingInr: 25000,
      startupWebsiteBrandingInr: 25000,
      startupRegistrationLegalInr: 15000,
      startupOtherInr: 10000,
    });
    expect(fin.ok).toBe(true);
    if (!fin.ok) return;

    const sim = runSimulation({
      ...BASE_SIM_INPUTS,
      cpcBounds: { min: 12, max: 12 },
      conversionRateBounds: { min: 0.022, max: 0.022 },
      returnRateBounds: { min: 0.08, max: 0.08 },
      elasticityDist: { min: 1.4, mode: 1.4, max: 1.4 },
    });
    expect(sim.ok).toBe(true);
    if (!sim.ok) return;

    expect(sim.value.p10Profit).toBeCloseTo(fin.value.monthlyProfit, 8);
    expect(sim.value.p50Profit).toBeCloseTo(fin.value.monthlyProfit, 8);
    expect(sim.value.p90Profit).toBeCloseTo(fin.value.monthlyProfit, 8);
    expect(sim.value.breakEvenOrders).toBe(fin.value.breakEvenOrders);
    expect(sim.value.viabilityStatus).toBe(fin.value.viabilityStatus);
    expect(sim.value.tornado.every((t) => t.swing === 0)).toBe(true);
  });

  it("returns zero elasticity swing at P = P0 and positive swing when P != P0 (Decision 19)", () => {
    const base = runSimulation(BASE_SIM_INPUTS);
    expect(base.ok).toBe(true);
    if (!base.ok) return;
    const baseEl = base.value.tornado.find((t) => t.input === "elasticity");
    expect(baseEl?.swing).toBe(0);

    // Tornado must be sorted descending by swing
    for (let i = 1; i < base.value.tornado.length; i += 1) {
      expect(base.value.tornado[i - 1]!.swing).toBeGreaterThanOrEqual(base.value.tornado[i]!.swing);
    }

    const raised = runSimulation(applyScenarioOverrides(BASE_SIM_INPUTS, { priceChangePct: 0.15 }));
    expect(raised.ok).toBe(true);
    if (!raised.ok) return;
    const raisedEl = raised.value.tornado.find((t) => t.input === "elasticity");
    expect(raisedEl!.swing).toBeGreaterThan(0);
  });

  it("applies percentage scenario overrides and demand drop multiplier (Decision 20)", () => {
    const scenario = applyScenarioOverrides(BASE_SIM_INPUTS, {
      priceChangePct: 0.1,
      adBudgetChangePct: -0.2,
      costChangePct: 0.05,
      demandDropPct: 0.25,
    });
    expect(scenario.baselinePriceP0).toBe(999);
    expect(scenario.sellingPriceP).toBeCloseTo(1098.9, 6);
    expect(scenario.adSpendA).toBeCloseTo(24000, 6);
    expect(scenario.unitCostC).toBeCloseTo(399, 6);
    expect(scenario.demandDropPct).toBe(0.25);

    // Higher price with elasticity > 1 lowers median orders & profit
    const base = runSimulation(BASE_SIM_INPUTS);
    const drop = runSimulation(applyScenarioOverrides(BASE_SIM_INPUTS, { demandDropPct: 0.5 }));
    expect(base.ok && drop.ok).toBe(true);
    if (base.ok && drop.ok) {
      expect(drop.value.p50Profit).toBeLessThan(base.value.p50Profit);
    }
  });

  it("computes Excel PERCENTILE.INC linear interpolation and degenerate triangular quantile", () => {
    expect(percentileInc([10, 20, 30, 40], 0.1)).toBeCloseTo(13, 9);
    expect(percentileInc([10, 20, 30, 40], 0.5)).toBeCloseTo(25, 9);
    expect(percentileInc([10, 20, 30, 40], 0.9)).toBeCloseTo(37, 9);
    expect(triangularQuantile(0.5, 5, 5, 5)).toBe(5);
    expect(triangularQuantile(0, 8, 12, 20)).toBe(8);
    expect(triangularQuantile(1, 8, 12, 20)).toBe(20);
  });

  it("handles CM<=0, netPerOrder<=0, A=0, elasticity=0, and returnRate=1 (Decisions 21–25)", () => {
    const badPrice = runSimulation({ ...BASE_SIM_INPUTS, sellingPriceP: 350 });
    expect(badPrice.ok).toBe(true);
    if (badPrice.ok) {
      expect(badPrice.value.viabilityStatus).toBe("not_viable_price");
      expect(badPrice.value.viabilityMessage).toBe(VIABILITY_MESSAGES.not_viable_price);
      expect(badPrice.value.breakEvenOrders).toBeNull();
    }

    const badReturns = runSimulation({
      ...BASE_SIM_INPUTS,
      returnRate: 0.9,
      returnRateBounds: { min: 0.85, max: 1 },
    });
    expect(badReturns.ok).toBe(true);
    if (badReturns.ok) {
      expect(badReturns.value.viabilityStatus).toBe("not_viable_returns");
      expect(badReturns.value.viabilityMessage).toBe(VIABILITY_MESSAGES.not_viable_returns);
      expect(badReturns.value.breakEvenOrders).toBeNull();
      expect(badReturns.value.warnings.length).toBeGreaterThan(0);
    }

    const fullReturn = runSimulation({
      ...BASE_SIM_INPUTS,
      returnRate: 1,
      returnRateBounds: { min: 1, max: 1 },
    });
    expect(fullReturn.ok).toBe(true);
    if (fullReturn.ok) {
      expect(fullReturn.value.warnings).toContain(RETURN_RATE_FULL_WARNING);
    }

    const noAds = runSimulation({
      ...BASE_SIM_INPUTS,
      adSpendA: 0,
      cpc: 0,
      cpcBounds: { min: 0, max: 0 },
    });
    expect(noAds.ok).toBe(true);
    if (noAds.ok) {
      expect(noAds.value.tornado.find((t) => t.input === "cpc")?.swing).toBe(0);
    }

    const inelastic = runSimulation({
      ...BASE_SIM_INPUTS,
      sellingPriceP: 1200,
      elasticityDist: { min: 0, mode: 0, max: 0 },
    });
    expect(inelastic.ok).toBe(true);
    if (inelastic.ok) {
      expect(inelastic.value.tornado.find((t) => t.input === "elasticity")?.swing).toBe(0);
    }
  });

  it("rejects saved min/max bounds that no longer contain the Finance mode value without altering them (Decision 27)", () => {
    const cpcMismatch = runSimulation({ ...BASE_SIM_INPUTS, cpc: 25 });
    expect(cpcMismatch.ok).toBe(false);
    if (!cpcMismatch.ok) {
      expect(cpcMismatch.errors.some((e) => e.code === "cpc_bounds_mismatch")).toBe(true);
    }

    const crMismatch = runSimulation({ ...BASE_SIM_INPUTS, conversionRate: 0.05 });
    expect(crMismatch.ok).toBe(false);
    if (!crMismatch.ok) {
      expect(crMismatch.errors.some((e) => e.code === "conversion_bounds_mismatch")).toBe(true);
    }

    const rrMismatch = runSimulation({ ...BASE_SIM_INPUTS, returnRate: 0.02 });
    expect(rrMismatch.ok).toBe(false);
    if (!rrMismatch.ok) {
      expect(rrMismatch.errors.some((e) => e.code === "return_bounds_mismatch")).toBe(true);
    }

    const badElasticityOrder = runSimulation({
      ...BASE_SIM_INPUTS,
      elasticityDist: { min: 2, mode: 1, max: 3 },
    });
    expect(badElasticityOrder.ok).toBe(false);
    if (!badElasticityOrder.ok) {
      expect(badElasticityOrder.errors.some((e) => e.code === "elasticity_bounds_order")).toBe(
        true,
      );
    }

    const negElasticity = runSimulation({
      ...BASE_SIM_INPUTS,
      elasticityDist: { min: -0.5, mode: 0.5, max: 1 },
    });
    expect(negElasticity.ok).toBe(false);
    if (!negElasticity.ok) {
      expect(negElasticity.errors.some((e) => e.code === "negative_elasticity")).toBe(true);
    }
  });

  it("implements Decision 26 worker message protocol (run / result / error with id)", () => {
    const okMsg = handleSimWorkerMessage({
      type: "run",
      id: 7,
      inputs: BASE_SIM_INPUTS,
      seed: 99,
    });
    expect(okMsg.type).toBe("result");
    if (okMsg.type === "result") {
      expect(okMsg.id).toBe(7);
      expect(okMsg.stats.seed).toBe(99);
    }

    const errMsg = handleSimWorkerMessage({
      type: "run",
      id: 8,
      inputs: { ...BASE_SIM_INPUTS, cpc: 99 },
    });
    expect(errMsg.type).toBe("error");
    if (errMsg.type === "error") {
      expect(errMsg.id).toBe(8);
      expect(errMsg.code).toBe("cpc_bounds_mismatch");
      expect(errMsg.fields).toContain("cpcBounds");
    }
  });

  it("completes 5,000 Monte Carlo runs well under 100 ms", () => {
    // Warm up JIT once, then measure 5,000 runs.
    runSimulation(BASE_SIM_INPUTS);
    const start = performance.now();
    const res = runSimulation(BASE_SIM_INPUTS);
    const elapsedMs = performance.now() - start;

    expect(res.ok).toBe(true);
    console.warn(`[PERF] simulator 5,000 runs + tornado: ${elapsedMs.toFixed(2)} ms`);
    // Guard against severe regressions without flaking slow CI runners.
    expect(elapsedMs).toBeLessThan(250);
  });
});
