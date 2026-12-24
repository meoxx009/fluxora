import { DEMO_NUMERIC_INPUTS } from "@/content/demo";
import type { FinanceInputs } from "./finance";
import {
  DEFAULT_SIMULATION_RUNS,
  DEFAULT_SIMULATION_SEED,
  applyScenarioOverrides,
  type MinMaxBounds,
  type ScenarioOverrides,
  type SimulatorInputs,
  type SimulatorOutputs,
  type TornadoInputKey,
  type TriangularDist,
} from "./simulator";

export interface SimulatorBoundsState {
  cpcBounds: MinMaxBounds;
  conversionRateBounds: MinMaxBounds;
  returnRateBounds: MinMaxBounds;
  elasticityDist: TriangularDist;
}

export interface SimulatorBoundsDraft {
  cpcMin: string;
  cpcMax: string;
  crMinPct: string;
  crMaxPct: string;
  rrMinPct: string;
  rrMaxPct: string;
  elMin: string;
  elMode: string;
  elMax: string;
}

export interface SavedSimulationRecord {
  id: string;
  name: string;
  seed: number;
  assumptions: {
    inputs: SimulatorInputs;
    overrides: Required<ScenarioOverrides>;
    seed: number;
  };
  result: SimulatorOutputs;
  created_at: string;
}

export const ZERO_SCENARIO_OVERRIDES: Required<ScenarioOverrides> = {
  priceChangePct: 0,
  adBudgetChangePct: 0,
  costChangePct: 0,
  demandDropPct: 0,
};

export const TORNADO_LABELS: Record<TornadoInputKey, string> = {
  cpc: "Cost per click (CPC)",
  conversionRate: "Conversion rate",
  returnRate: "Return rate (RTO)",
  elasticity: "Price elasticity",
};

export function getDemoBoundsState(): SimulatorBoundsState {
  return {
    cpcBounds: { ...DEMO_NUMERIC_INPUTS.cpcBounds },
    conversionRateBounds: { ...DEMO_NUMERIC_INPUTS.conversionRateBounds },
    returnRateBounds: { ...DEMO_NUMERIC_INPUTS.returnRateBounds },
    elasticityDist: { ...DEMO_NUMERIC_INPUTS.elasticityDist },
  };
}

/**
 * Default bounds for a signed-in idea that already has Finance inputs saved:
 * anchors mode at Finance value and starts with clean min=mode=max so Finance === Simulator
 * until the founder widens any range explicitly (Decision 27).
 */
export function buildMatchedBounds(finance: FinanceInputs): SimulatorBoundsState {
  return {
    cpcBounds: { min: finance.cpc, max: finance.cpc },
    conversionRateBounds: { min: finance.conversionRate, max: finance.conversionRate },
    returnRateBounds: { min: finance.returnRate, max: finance.returnRate },
    elasticityDist: {
      min: DEMO_NUMERIC_INPUTS.elasticityDist.mode,
      mode: DEMO_NUMERIC_INPUTS.elasticityDist.mode,
      max: DEMO_NUMERIC_INPUTS.elasticityDist.mode,
    },
  };
}

export function boundsStateToDraft(bounds: SimulatorBoundsState): SimulatorBoundsDraft {
  return {
    cpcMin: String(bounds.cpcBounds.min),
    cpcMax: String(bounds.cpcBounds.max),
    crMinPct: String(Number((bounds.conversionRateBounds.min * 100).toFixed(4))),
    crMaxPct: String(Number((bounds.conversionRateBounds.max * 100).toFixed(4))),
    rrMinPct: String(Number((bounds.returnRateBounds.min * 100).toFixed(4))),
    rrMaxPct: String(Number((bounds.returnRateBounds.max * 100).toFixed(4))),
    elMin: String(bounds.elasticityDist.min),
    elMode: String(bounds.elasticityDist.mode),
    elMax: String(bounds.elasticityDist.max),
  };
}

export function parseBoundsDraft(draft: SimulatorBoundsDraft): SimulatorBoundsState {
  const num = (v: string) => {
    const t = v.trim();
    if (t === "") return Number.NaN;
    return Number(t);
  };
  return {
    cpcBounds: { min: num(draft.cpcMin), max: num(draft.cpcMax) },
    conversionRateBounds: { min: num(draft.crMinPct) / 100, max: num(draft.crMaxPct) / 100 },
    returnRateBounds: { min: num(draft.rrMinPct) / 100, max: num(draft.rrMaxPct) / 100 },
    elasticityDist: { min: num(draft.elMin), mode: num(draft.elMode), max: num(draft.elMax) },
  };
}

/**
 * Build SimulatorInputs where Finance owns baselinePriceP0 and the mode values for
 * cpc, conversionRate, and returnRate (Decision 27 — never duplicated).
 */
export function buildSimulatorInputs(
  finance: FinanceInputs,
  bounds: SimulatorBoundsState,
  overrides: Required<ScenarioOverrides>,
  seed: number = DEFAULT_SIMULATION_SEED,
  runs: number = DEFAULT_SIMULATION_RUNS,
): SimulatorInputs {
  const base: SimulatorInputs = {
    baselinePriceP0: finance.sellingPriceP,
    sellingPriceP: finance.sellingPriceP,
    unitCostC: finance.unitCostC,
    feePct: finance.feePct,
    returnLossL: finance.returnLossL,
    fixedCostsF: finance.fixedCostsF,
    adSpendA: finance.adSpendA,
    organicVisits: finance.organicVisits,
    demandDropPct: 0,
    cpc: finance.cpc,
    cpcBounds: { ...bounds.cpcBounds },
    conversionRate: finance.conversionRate,
    conversionRateBounds: { ...bounds.conversionRateBounds },
    returnRate: finance.returnRate,
    returnRateBounds: { ...bounds.returnRateBounds },
    elasticityDist: { ...bounds.elasticityDist },
    seed,
    runs,
  };

  return applyScenarioOverrides(base, overrides);
}

/**
 * Reset a single sampled variable's bounds safely to the current Finance mode value.
 */
export function resetVariableRangeDraft(
  draft: SimulatorBoundsDraft,
  target: "cpcBounds" | "conversionRateBounds" | "returnRateBounds" | "elasticityDist",
  finance: FinanceInputs,
): SimulatorBoundsDraft {
  if (target === "cpcBounds") {
    const val = String(finance.cpc);
    return { ...draft, cpcMin: val, cpcMax: val };
  }
  if (target === "conversionRateBounds") {
    const val = String(Number((finance.conversionRate * 100).toFixed(4)));
    return { ...draft, crMinPct: val, crMaxPct: val };
  }
  if (target === "returnRateBounds") {
    const val = String(Number((finance.returnRate * 100).toFixed(4)));
    return { ...draft, rrMinPct: val, rrMaxPct: val };
  }
  const el = String(DEMO_NUMERIC_INPUTS.elasticityDist.mode);
  return { ...draft, elMin: el, elMode: el, elMax: el };
}

export function formatSignedPct(decimal: number): string {
  const pct = Math.round(decimal * 100);
  if (pct > 0) return `+${pct}%`;
  return `${pct}%`;
}

export function coerceSavedSimulation(row: unknown): SavedSimulationRecord | null {
  if (!row || typeof row !== "object") return null;
  const r = row as Record<string, unknown>;
  if (typeof r.id !== "string" || typeof r.name !== "string" || typeof r.created_at !== "string") {
    return null;
  }
  const assumptions = r.assumptions as Record<string, unknown> | undefined;
  const result = r.result as Record<string, unknown> | undefined;
  if (!assumptions || !result) return null;
  if (
    typeof result.p10Profit !== "number" ||
    typeof result.p50Profit !== "number" ||
    typeof result.p90Profit !== "number" ||
    typeof result.probProfitPositive !== "number"
  ) {
    return null;
  }

  return {
    id: r.id,
    name: r.name,
    seed: typeof assumptions.seed === "number" ? assumptions.seed : DEFAULT_SIMULATION_SEED,
    assumptions: assumptions as SavedSimulationRecord["assumptions"],
    result: result as unknown as SimulatorOutputs,
    created_at: r.created_at,
  };
}
