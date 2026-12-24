/**
 * FLUXORA Decision Simulator — pure Monte Carlo & sensitivity math.
 * Governed by docs/formulas-spec.md §5 (Decisions 1–27) & §6.
 *
 * Imports profit, unit economics, and break-even directly from ./finance
 * (Decision 1 — single source of truth; zero duplicated formulas).
 */

import {
  RETURN_RATE_FULL_WARNING,
  computeBreakEvenOrders,
  computeProfit,
  computeUnitEconomics,
  type ViabilityStatus,
} from "./finance";

export const DEFAULT_SIMULATION_SEED = 42;
export const DEFAULT_SIMULATION_RUNS = 5000;
export const DEFAULT_HISTOGRAM_BINS = 14;
export const SLIDER_DEBOUNCE_MS = 150;

export interface HistogramBin {
  start: number;
  end: number;
  midpoint: number;
  count: number;
  isPositive: boolean;
}

export interface MinMaxBounds {
  min: number;
  max: number;
}

export interface TriangularDist {
  min: number;
  mode: number;
  max: number;
}

export type TornadoInputKey = "cpc" | "conversionRate" | "returnRate" | "elasticity";

export interface TornadoEntry {
  input: TornadoInputKey;
  lowProfit: number;
  highProfit: number;
  swing: number;
}

export interface SimulatorInputs {
  baselinePriceP0: number;
  sellingPriceP: number;
  unitCostC: number;
  feePct: number;
  returnLossL: number;
  fixedCostsF: number;
  adSpendA: number;
  organicVisits: number;
  demandDropPct: number;
  /** Point value from Finance (= mode; ignored when adSpendA === 0). */
  cpc: number;
  /** Saved min/max bounds only — mode is never stored twice (Decision 27). */
  cpcBounds: MinMaxBounds;
  /** Point value from Finance (= mode). */
  conversionRate: number;
  conversionRateBounds: MinMaxBounds;
  /** Point value from Finance (= mode). */
  returnRate: number;
  returnRateBounds: MinMaxBounds;
  /** Simulator-only input; full triangular tuple. */
  elasticityDist: TriangularDist;
  seed?: number;
  runs?: number;
}

export interface SimulatorOutputs {
  p10Profit: number;
  p50Profit: number;
  p90Profit: number;
  probProfitPositive: number;
  breakEvenOrders: number | null;
  viabilityStatus: ViabilityStatus;
  viabilityMessage: string | null;
  tornado: TornadoEntry[];
  histogram: HistogramBin[];
  seed: number;
  runs: number;
  warnings: string[];
}

export interface ScenarioOverrides {
  /** Decimal delta from baseline selling price (e.g. 0.10 = +10%, -0.10 = -10%). */
  priceChangePct?: number;
  /** Decimal delta from baseline ad spend (e.g. 0.25 = +25%). */
  adBudgetChangePct?: number;
  /** Decimal delta from baseline unit variable cost (e.g. -0.05 = -5%). */
  costChangePct?: number;
  /** Decimal demand drop multiplying orders0 by (1 - demandDropPct). */
  demandDropPct?: number;
}

export interface SimulatorValidationError {
  field: string;
  code: string;
  message: string;
}

export type SimulatorResult =
  { ok: true; value: SimulatorOutputs } | { ok: false; errors: SimulatorValidationError[] };

/* ---------------------------------------------------------------------------
 * Decision 16: Mulberry32 seeded PRNG
 * --------------------------------------------------------------------------- */

export function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return function next(): number {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------------------------------------------------------------------------
 * Decision 19 & 24: Closed-form triangular quantile (sampling + tornado P10/P90)
 * --------------------------------------------------------------------------- */

export function triangularQuantile(u: number, min: number, mode: number, max: number): number {
  if (min === mode && mode === max) {
    return min;
  }
  const clampedU = u <= 0 ? 0 : u >= 1 ? 1 : u;
  const span = max - min;
  const fc = (mode - min) / span;

  if (clampedU < fc) {
    return min + Math.sqrt(clampedU * span * (mode - min));
  }
  return max - Math.sqrt((1 - clampedU) * span * (max - mode));
}

/* ---------------------------------------------------------------------------
 * Decision 17: Linear interpolation percentile (matches Excel PERCENTILE.INC)
 * --------------------------------------------------------------------------- */

export function percentileInc(sortedValues: ArrayLike<number>, p: number): number {
  const n = sortedValues.length;
  if (n === 0) {
    return Number.NaN;
  }
  if (n === 1) {
    return sortedValues[0] ?? Number.NaN;
  }
  const clampedP = p <= 0 ? 0 : p >= 1 ? 1 : p;
  const index = clampedP * (n - 1);
  const lo = Math.floor(index);
  const hi = Math.ceil(index);
  const loVal = sortedValues[lo] ?? 0;
  const hiVal = sortedValues[hi] ?? loVal;
  if (lo === hi) {
    return loVal;
  }
  const frac = index - lo;
  return loVal + frac * (hiVal - loVal);
}

/* ---------------------------------------------------------------------------
 * Validation (Decisions 22, 23, 24, 25, 27)
 * Never silently clamp or alter saved min/max bounds!
 * --------------------------------------------------------------------------- */

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function validateSimulatorInputs(inputs: SimulatorInputs): SimulatorValidationError[] {
  const errors: SimulatorValidationError[] = [];
  const push = (field: string, code: string, message: string) => {
    errors.push({ field, code, message });
  };

  if (!isFiniteNumber(inputs.baselinePriceP0) || inputs.baselinePriceP0 <= 0) {
    push("baselinePriceP0", "invalid_baseline_price", "Baseline price P0 must be greater than 0.");
  }
  if (!isFiniteNumber(inputs.sellingPriceP) || inputs.sellingPriceP <= 0) {
    push("sellingPriceP", "invalid_price", "Selling price must be greater than 0.");
  }
  if (!isFiniteNumber(inputs.unitCostC) || inputs.unitCostC < 0) {
    push("unitCostC", "negative_cost", "Unit variable cost cannot be negative.");
  }
  if (!isFiniteNumber(inputs.feePct) || inputs.feePct < 0 || inputs.feePct > 1) {
    push("feePct", "invalid_fee_pct", "Payment fee must be between 0% and 100%.");
  }
  if (!isFiniteNumber(inputs.returnLossL) || inputs.returnLossL < 0) {
    push("returnLossL", "negative_return_loss", "Return loss per order cannot be negative.");
  }
  if (!isFiniteNumber(inputs.fixedCostsF) || inputs.fixedCostsF < 0) {
    push("fixedCostsF", "negative_fixed_costs", "Fixed monthly costs cannot be negative.");
  }
  if (!isFiniteNumber(inputs.adSpendA) || inputs.adSpendA < 0) {
    push("adSpendA", "negative_ad_spend", "Monthly ad spend cannot be negative.");
  }
  if (!isFiniteNumber(inputs.organicVisits) || inputs.organicVisits < 0) {
    push("organicVisits", "negative_organic_visits", "Organic monthly visits cannot be negative.");
  }
  if (
    !isFiniteNumber(inputs.demandDropPct) ||
    inputs.demandDropPct < 0 ||
    inputs.demandDropPct > 1
  ) {
    push("demandDropPct", "invalid_demand_drop", "Demand drop must be between 0% and 100%.");
  }

  // CPC validation: ignored when adSpendA === 0 (Decision 22).
  if (isFiniteNumber(inputs.adSpendA) && inputs.adSpendA > 0) {
    if (!isFiniteNumber(inputs.cpc) || inputs.cpc <= 0) {
      push("cpc", "invalid_cpc", "Cost per click must be greater than 0 when ad spend is above 0.");
    } else if (!isFiniteNumber(inputs.cpcBounds?.min) || !isFiniteNumber(inputs.cpcBounds?.max)) {
      push("cpcBounds", "invalid_cpc_bounds", "CPC min and max bounds must be valid numbers.");
    } else {
      if (inputs.cpcBounds.min <= 0) {
        push("cpcBounds.min", "invalid_cpc_min", "CPC minimum must be greater than 0.");
      }
      if (inputs.cpcBounds.min > inputs.cpc || inputs.cpc > inputs.cpcBounds.max) {
        push(
          "cpcBounds",
          "cpc_bounds_mismatch",
          "Saved CPC min/max bounds do not contain the Finance Planner CPC value. Update the bounds explicitly.",
        );
      }
    }
  }

  // Conversion rate bounds (0 <= min <= mode <= max <= 1; mode from Finance)
  if (
    !isFiniteNumber(inputs.conversionRate) ||
    inputs.conversionRate < 0 ||
    inputs.conversionRate > 1
  ) {
    push(
      "conversionRate",
      "invalid_conversion_rate",
      "Conversion rate must be between 0% and 100%.",
    );
  } else if (
    !isFiniteNumber(inputs.conversionRateBounds?.min) ||
    !isFiniteNumber(inputs.conversionRateBounds?.max)
  ) {
    push(
      "conversionRateBounds",
      "invalid_conversion_bounds",
      "Conversion rate min and max bounds must be valid numbers.",
    );
  } else {
    if (inputs.conversionRateBounds.min < 0 || inputs.conversionRateBounds.max > 1) {
      push(
        "conversionRateBounds",
        "conversion_bounds_range",
        "Conversion rate bounds must be between 0% and 100%.",
      );
    }
    if (
      inputs.conversionRateBounds.min > inputs.conversionRate ||
      inputs.conversionRate > inputs.conversionRateBounds.max
    ) {
      push(
        "conversionRateBounds",
        "conversion_bounds_mismatch",
        "Saved conversion rate min/max bounds do not contain the Finance Planner value. Update the bounds explicitly.",
      );
    }
  }

  // Return rate bounds (0 <= min <= mode <= max <= 1; mode from Finance)
  if (!isFiniteNumber(inputs.returnRate) || inputs.returnRate < 0 || inputs.returnRate > 1) {
    push("returnRate", "invalid_return_rate", "Return rate must be between 0% and 100%.");
  } else if (
    !isFiniteNumber(inputs.returnRateBounds?.min) ||
    !isFiniteNumber(inputs.returnRateBounds?.max)
  ) {
    push(
      "returnRateBounds",
      "invalid_return_bounds",
      "Return rate min and max bounds must be valid numbers.",
    );
  } else {
    if (inputs.returnRateBounds.min < 0 || inputs.returnRateBounds.max > 1) {
      push(
        "returnRateBounds",
        "return_bounds_range",
        "Return rate bounds must be between 0% and 100%.",
      );
    }
    if (
      inputs.returnRateBounds.min > inputs.returnRate ||
      inputs.returnRate > inputs.returnRateBounds.max
    ) {
      push(
        "returnRateBounds",
        "return_bounds_mismatch",
        "Saved return rate min/max bounds do not contain the Finance Planner value. Update the bounds explicitly.",
      );
    }
  }

  // Elasticity (Simulator-only; >= 0, min <= mode <= max, Decision 24 & 25)
  const el = inputs.elasticityDist;
  if (!el || !isFiniteNumber(el.min) || !isFiniteNumber(el.mode) || !isFiniteNumber(el.max)) {
    push("elasticityDist", "invalid_elasticity", "Elasticity min, mode, and max must be numbers.");
  } else {
    if (el.min < 0 || el.mode < 0 || el.max < 0) {
      push("elasticityDist", "negative_elasticity", "Price elasticity cannot be negative.");
    }
    if (el.min > el.mode || el.mode > el.max) {
      push(
        "elasticityDist",
        "elasticity_bounds_order",
        "Elasticity must satisfy min <= mode <= max.",
      );
    }
  }

  const runs = inputs.runs ?? DEFAULT_SIMULATION_RUNS;
  if (!Number.isInteger(runs) || runs < 1) {
    push("runs", "invalid_runs", "Simulation run count must be a positive integer.");
  }

  const seed = inputs.seed ?? DEFAULT_SIMULATION_SEED;
  if (!isFiniteNumber(seed)) {
    push("seed", "invalid_seed", "Simulation seed must be a finite number.");
  }

  return errors;
}

/* ---------------------------------------------------------------------------
 * Scenario helper (Decision 20)
 * --------------------------------------------------------------------------- */

export function applyScenarioOverrides(
  base: SimulatorInputs,
  overrides: ScenarioOverrides,
): SimulatorInputs {
  const priceDelta = overrides.priceChangePct ?? 0;
  const adDelta = overrides.adBudgetChangePct ?? 0;
  const costDelta = overrides.costChangePct ?? 0;

  return {
    ...base,
    sellingPriceP: base.sellingPriceP * (1 + priceDelta),
    adSpendA: base.adSpendA * (1 + adDelta),
    unitCostC: base.unitCostC * (1 + costDelta),
    demandDropPct: overrides.demandDropPct ?? base.demandDropPct,
  };
}

/* ---------------------------------------------------------------------------
 * Single evaluation reusing finance.ts profit directly (Decision 1, 15, 20, 27)
 * --------------------------------------------------------------------------- */

function evaluateProfitPoint(
  inputs: SimulatorInputs,
  cpcVal: number,
  conversionRateVal: number,
  returnRateVal: number,
  elasticityVal: number,
): number {
  const paidTraffic = inputs.adSpendA > 0 ? inputs.adSpendA / cpcVal : 0;
  const traffic = paidTraffic + inputs.organicVisits;
  const orders0 = traffic * conversionRateVal * (1 - inputs.demandDropPct);
  const demandAdj = Math.pow(inputs.sellingPriceP / inputs.baselinePriceP0, -elasticityVal);
  const orders = Math.max(0, orders0 * demandAdj);

  return computeProfit({
    orders,
    sellingPriceP: inputs.sellingPriceP,
    unitCostC: inputs.unitCostC,
    feePct: inputs.feePct,
    returnRate: returnRateVal,
    returnLossL: inputs.returnLossL,
    fixedCostsF: inputs.fixedCostsF,
    adSpendA: inputs.adSpendA,
  });
}

/* ---------------------------------------------------------------------------
 * Main Monte Carlo simulation & Tornado sensitivity
 * --------------------------------------------------------------------------- */

export function runSimulation(inputs: SimulatorInputs): SimulatorResult {
  const errors = validateSimulatorInputs(inputs);
  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const runs = inputs.runs ?? DEFAULT_SIMULATION_RUNS;
  const seed = Math.trunc(inputs.seed ?? DEFAULT_SIMULATION_SEED);
  const rng = createMulberry32(seed);
  const profits = new Float64Array(runs);

  const cpcMin = inputs.cpcBounds.min;
  const cpcMode = inputs.cpc;
  const cpcMax = inputs.cpcBounds.max;
  const crMin = inputs.conversionRateBounds.min;
  const crMode = inputs.conversionRate;
  const crMax = inputs.conversionRateBounds.max;
  const rrMin = inputs.returnRateBounds.min;
  const rrMode = inputs.returnRate;
  const rrMax = inputs.returnRateBounds.max;
  const elMin = inputs.elasticityDist.min;
  const elMode = inputs.elasticityDist.mode;
  const elMax = inputs.elasticityDist.max;

  const hasPaidAds = inputs.adSpendA > 0;
  const priceRatio = inputs.sellingPriceP / inputs.baselinePriceP0;
  const demandFactor = 1 - inputs.demandDropPct;

  let positiveCount = 0;
  for (let i = 0; i < runs; i += 1) {
    // Draw all 4 variates in a deterministic order so seeds remain reproducible.
    const cpcSample = hasPaidAds ? triangularQuantile(rng(), cpcMin, cpcMode, cpcMax) : 0;
    const crSample = triangularQuantile(rng(), crMin, crMode, crMax);
    const rrSample = triangularQuantile(rng(), rrMin, rrMode, rrMax);
    const elSample = triangularQuantile(rng(), elMin, elMode, elMax);

    const paidTraffic = hasPaidAds ? inputs.adSpendA / cpcSample : 0;
    const orders0 = (paidTraffic + inputs.organicVisits) * crSample * demandFactor;
    const orders = Math.max(0, orders0 * Math.pow(priceRatio, -elSample));

    // Reuse finance.computeProfit directly (Decision 1 — single source of truth).
    const profit = computeProfit({
      orders,
      sellingPriceP: inputs.sellingPriceP,
      unitCostC: inputs.unitCostC,
      feePct: inputs.feePct,
      returnRate: rrSample,
      returnLossL: inputs.returnLossL,
      fixedCostsF: inputs.fixedCostsF,
      adSpendA: inputs.adSpendA,
    });

    profits[i] = profit;
    if (profit > 0) {
      positiveCount += 1;
    }
  }

  profits.sort();

  const p10Profit = percentileInc(profits, 0.1);
  const p50Profit = percentileInc(profits, 0.5);
  const p90Profit = percentileInc(profits, 0.9);
  const probProfitPositive = positiveCount / runs;

  // Build equal-width profit histogram bins directly inside simulator.ts (zero math in UI).
  const minProfit = profits[0] ?? 0;
  const maxProfit = profits[runs - 1] ?? minProfit;
  const histogram: HistogramBin[] = [];
  if (Math.abs(maxProfit - minProfit) < 1e-6) {
    histogram.push({
      start: minProfit,
      end: maxProfit,
      midpoint: minProfit,
      count: runs,
      isPositive: minProfit > 0,
    });
  } else {
    const binCount = DEFAULT_HISTOGRAM_BINS;
    const width = (maxProfit - minProfit) / binCount;
    const counts = new Int32Array(binCount);
    for (let i = 0; i < runs; i += 1) {
      const val = profits[i] ?? minProfit;
      const rawIdx = Math.floor((val - minProfit) / width);
      const idx = rawIdx >= binCount ? binCount - 1 : rawIdx < 0 ? 0 : rawIdx;
      counts[idx] = (counts[idx] ?? 0) + 1;
    }
    for (let b = 0; b < binCount; b += 1) {
      const start = minProfit + b * width;
      const end = b === binCount - 1 ? maxProfit : start + width;
      const midpoint = (start + end) / 2;
      histogram.push({
        start,
        end,
        midpoint,
        count: counts[b] ?? 0,
        isPositive: midpoint > 0,
      });
    }
  }

  // Decisions 18 & 21: reuse finance.ts directly at scenario P, C, F, A and returnRate mode.
  const unit = computeUnitEconomics({
    sellingPriceP: inputs.sellingPriceP,
    unitCostC: inputs.unitCostC,
    feePct: inputs.feePct,
    returnRate: rrMode,
    returnLossL: inputs.returnLossL,
  });
  const breakEvenOrders = computeBreakEvenOrders({
    fixedCostsF: inputs.fixedCostsF,
    adSpendA: inputs.adSpendA,
    sellingPriceP: inputs.sellingPriceP,
    unitCostC: inputs.unitCostC,
    feePct: inputs.feePct,
    returnRate: rrMode,
    returnLossL: inputs.returnLossL,
  });

  // Decision 19: Tornado sensitivity using P10/P90 closed-form triangular quantiles, others at mode.
  const tornadoEntries: TornadoEntry[] = [
    (() => {
      if (!hasPaidAds) {
        const base = evaluateProfitPoint(inputs, 1, crMode, rrMode, elMode);
        return { input: "cpc" as const, lowProfit: base, highProfit: base, swing: 0 };
      }
      const lowProfit = evaluateProfitPoint(
        inputs,
        triangularQuantile(0.1, cpcMin, cpcMode, cpcMax),
        crMode,
        rrMode,
        elMode,
      );
      const highProfit = evaluateProfitPoint(
        inputs,
        triangularQuantile(0.9, cpcMin, cpcMode, cpcMax),
        crMode,
        rrMode,
        elMode,
      );
      return {
        input: "cpc" as const,
        lowProfit,
        highProfit,
        swing: Math.abs(highProfit - lowProfit),
      };
    })(),
    (() => {
      const lowProfit = evaluateProfitPoint(
        inputs,
        cpcMode,
        triangularQuantile(0.1, crMin, crMode, crMax),
        rrMode,
        elMode,
      );
      const highProfit = evaluateProfitPoint(
        inputs,
        cpcMode,
        triangularQuantile(0.9, crMin, crMode, crMax),
        rrMode,
        elMode,
      );
      return {
        input: "conversionRate" as const,
        lowProfit,
        highProfit,
        swing: Math.abs(highProfit - lowProfit),
      };
    })(),
    (() => {
      const lowProfit = evaluateProfitPoint(
        inputs,
        cpcMode,
        crMode,
        triangularQuantile(0.1, rrMin, rrMode, rrMax),
        elMode,
      );
      const highProfit = evaluateProfitPoint(
        inputs,
        cpcMode,
        crMode,
        triangularQuantile(0.9, rrMin, rrMode, rrMax),
        elMode,
      );
      return {
        input: "returnRate" as const,
        lowProfit,
        highProfit,
        swing: Math.abs(highProfit - lowProfit),
      };
    })(),
    (() => {
      const lowProfit = evaluateProfitPoint(
        inputs,
        cpcMode,
        crMode,
        rrMode,
        triangularQuantile(0.1, elMin, elMode, elMax),
      );
      const highProfit = evaluateProfitPoint(
        inputs,
        cpcMode,
        crMode,
        rrMode,
        triangularQuantile(0.9, elMin, elMode, elMax),
      );
      return {
        input: "elasticity" as const,
        lowProfit,
        highProfit,
        swing: Math.abs(highProfit - lowProfit),
      };
    })(),
  ].sort((a, b) => b.swing - a.swing);

  const warnings: string[] = [];
  if (rrMode === 1) {
    warnings.push(RETURN_RATE_FULL_WARNING);
  } else if (rrMax === 1) {
    warnings.push(
      "Maximum return rate bound is 100%: worst-case draws treat all orders as returned.",
    );
  }

  return {
    ok: true,
    value: {
      p10Profit,
      p50Profit,
      p90Profit,
      probProfitPositive,
      breakEvenOrders,
      viabilityStatus: unit.viabilityStatus,
      viabilityMessage: unit.viabilityMessage,
      tornado: tornadoEntries,
      histogram,
      seed,
      runs,
      warnings,
    },
  };
}
