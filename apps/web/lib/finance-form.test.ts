import { describe, expect, it } from "vitest";

import { calculateFinance, buildFinanceChartBars } from "./finance";
import {
  EMPTY_FINANCE_DRAFT,
  coerceStoredFinanceInputs,
  financeInputsToDraft,
  formatOrderCount,
  getDemoFinanceInputs,
  isDraftEmpty,
  parseFinanceDraft,
} from "./finance-form";

describe("finance-form helpers", () => {
  it("round-trips demo FinanceInputs through draft strings without altering values", () => {
    const demo = getDemoFinanceInputs();
    const draft = financeInputsToDraft(demo);

    expect(draft.feePct).toBe("2.5");
    expect(draft.returnRate).toBe("8");
    expect(draft.conversionRate).toBe("2.2");

    const parsed = parseFinanceDraft(draft);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.inputs.feePct).toBeCloseTo(0.025, 9);
    expect(parsed.inputs.returnRate).toBeCloseTo(0.08, 9);
    expect(parsed.inputs.conversionRate).toBeCloseTo(0.022, 9);
    expect(parsed.inputs.sellingPriceP).toBe(999);
    expect(parsed.inputs.startupOpeningInventoryInr).toBe(75000);
  });

  it("treats blank cpc as 0 when adSpendA is 0", () => {
    const demo = getDemoFinanceInputs();
    const draft = financeInputsToDraft(demo);
    draft.adSpendA = "0";
    draft.cpc = "";

    const parsed = parseFinanceDraft(draft);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.inputs.adSpendA).toBe(0);
      expect(parsed.inputs.cpc).toBe(0);
    }
  });

  it("reports empty drafts and validates invalid strings", () => {
    expect(isDraftEmpty(EMPTY_FINANCE_DRAFT)).toBe(true);
    const parsed = parseFinanceDraft(EMPTY_FINANCE_DRAFT);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) {
      expect(parsed.errors.length).toBeGreaterThanOrEqual(14);
    }
  });

  it("coerces valid stored JSONB and rejects incomplete objects", () => {
    const demo = getDemoFinanceInputs();
    expect(coerceStoredFinanceInputs(demo)).toEqual(demo);
    expect(coerceStoredFinanceInputs({ sellingPriceP: 999 })).toBeNull();
    expect(coerceStoredFinanceInputs(null)).toBeNull();
  });

  it("builds chart bars showing negative monthly profit plainly", () => {
    const demo = getDemoFinanceInputs();
    const res = calculateFinance(demo);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const bars = buildFinanceChartBars(demo, res.value);
    expect(bars).toHaveLength(3);
    expect(bars[0]?.tone).toBe("positive");
    expect(bars[1]?.tone).toBe("cost");
    expect(bars[2]?.label).toBe("Monthly loss");
    expect(bars[2]?.tone).toBe("loss");
    expect(bars[2]?.formattedValue).toBe("−₹7,959");
    expect(formatOrderCount(74.8)).toBe("74.8");
    expect(formatOrderCount(90)).toBe("90");
  });
});
