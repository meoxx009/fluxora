import { describe, expect, it } from "vitest";

import { getDemoFinanceInputs } from "./finance-form";
import { runSimulation } from "./simulator";
import {
  ZERO_SCENARIO_OVERRIDES,
  boundsStateToDraft,
  buildMatchedBounds,
  buildSimulatorInputs,
  coerceSavedSimulation,
  formatSignedPct,
  getDemoBoundsState,
  parseBoundsDraft,
  resetVariableRangeDraft,
} from "./simulator-form";

describe("simulator-form helpers", () => {
  it("builds matched bounds from Finance inputs and yields exact deterministic parity", () => {
    const fin = getDemoFinanceInputs();
    const matched = buildMatchedBounds(fin);
    const inputs = buildSimulatorInputs(fin, matched, ZERO_SCENARIO_OVERRIDES, 42, 5000);
    const res = runSimulation(inputs);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.value.p10Profit).toBeCloseTo(res.value.p50Profit, 8);
    expect(res.value.p50Profit).toBeCloseTo(res.value.p90Profit, 8);
    expect(res.value.histogram).toHaveLength(1);
    expect(res.value.histogram[0]?.count).toBe(5000);
  });

  it("round-trips bounds draft percentages and resets mismatched range explicitly", () => {
    const fin = getDemoFinanceInputs();
    const demoBounds = getDemoBoundsState();
    const draft = boundsStateToDraft(demoBounds);
    expect(draft.crMinPct).toBe("1.4");
    expect(draft.crMaxPct).toBe("3.4");
    expect(draft.rrMinPct).toBe("5");
    expect(draft.rrMaxPct).toBe("15");

    const parsed = parseBoundsDraft(draft);
    expect(parsed.conversionRateBounds.min).toBeCloseTo(0.014, 9);
    expect(parsed.returnRateBounds.max).toBeCloseTo(0.15, 9);

    const reset = resetVariableRangeDraft(draft, "cpcBounds", { ...fin, cpc: 25 });
    expect(reset.cpcMin).toBe("25");
    expect(reset.cpcMax).toBe("25");
  });

  it("formats signed percentages and coerces valid saved simulation rows", () => {
    expect(formatSignedPct(0.1)).toBe("+10%");
    expect(formatSignedPct(-0.2)).toBe("−20%".replace("−", "-"));
    expect(formatSignedPct(0)).toBe("0%");
    expect(coerceSavedSimulation(null)).toBeNull();
    expect(
      coerceSavedSimulation({
        id: "sim-1",
        name: "Base",
        created_at: "2026-12-24T00:00:00Z",
        assumptions: { seed: 42, inputs: {}, overrides: ZERO_SCENARIO_OVERRIDES },
        result: {
          p10Profit: -100,
          p50Profit: 200,
          p90Profit: 500,
          probProfitPositive: 0.6,
          breakEvenOrders: 90,
          viabilityStatus: "viable",
          viabilityMessage: null,
          tornado: [],
          histogram: [],
          seed: 42,
          runs: 5000,
          warnings: [],
        },
      }),
    ).not.toBeNull();
  });
});
