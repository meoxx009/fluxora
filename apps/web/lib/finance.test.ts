import { describe, expect, it } from "vitest";

import {
  PAYBACK_NOT_APPLICABLE_MESSAGE,
  PAYBACK_NOT_REACHED_MESSAGE,
  RETURN_RATE_FULL_WARNING,
  VIABILITY_MESSAGES,
  calculateFinance,
  computeBreakEvenOrders,
  computeProfit,
  formatContributionMarginPct,
  formatInr,
  formatPayback,
  formatProbabilityPct,
  type FinanceInputs,
} from "./finance";

const BASE_DEMO_INPUTS: FinanceInputs = {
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
};

describe("finance.ts (Decisions 1–27)", () => {
  it("computes the Jaipur demo baseline without intermediate rounding (Decisions 1, 3–8, 11–13, 27)", () => {
    const res = calculateFinance(BASE_DEMO_INPUTS);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const out = res.value;
    expect(out.initialInvestmentI).toBe(150000);
    expect(out.startupBudgetBreakdown).toEqual({
      openingInventory: 75000,
      packaging: 25000,
      websiteBranding: 25000,
      registrationLegal: 15000,
      other: 10000,
      total: 150000,
    });
    expect(out.paidTraffic).toBeCloseTo(2500, 9);
    expect(out.traffic).toBeCloseTo(3400, 9);
    expect(out.orders0).toBeCloseTo(74.8, 9);
    expect(out.paymentFeePerUnit).toBeCloseTo(24.975, 9);
    expect(out.contributionMargin).toBeCloseTo(594.025, 9);
    expect(out.contributionMarginPct).toBeCloseTo(594.025 / 999, 9);
    expect(out.netPerOrder).toBeCloseTo(535.303, 9);
    expect(out.monthlyProfit).toBeCloseTo(-7959.3356, 6);
    expect(out.breakEvenOrders).toBe(90);
    expect(out.viabilityStatus).toBe("viable");
    expect(out.viabilityMessage).toBeNull();
    expect(out.paybackDisplayState).toBe("not_reached");
    expect(out.paybackMonths).toBeNull();
    expect(out.breakEvenMonth).toBeNull();
    expect(formatPayback(out)).toBe(PAYBACK_NOT_REACHED_MESSAGE);
    expect(out.warnings).toEqual([]);
  });

  it("reaches payback and ceil break-even month when monthlyProfit > 0 (Decision 3)", () => {
    const res = calculateFinance({
      ...BASE_DEMO_INPUTS,
      organicVisits: 2500, // traffic = 5000, orders0 = 110
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const out = res.value;
    expect(out.orders0).toBeCloseTo(110, 9);
    expect(out.monthlyProfit).toBeCloseTo(110 * 535.303 - 48000, 6); // 10,883.33
    expect(out.paybackDisplayState).toBe("reached");
    expect(out.paybackMonths).toBeCloseTo(150000 / out.monthlyProfit, 9);
    expect(out.breakEvenMonth).toBe(Math.ceil(150000 / out.monthlyProfit));
    expect(formatPayback(out)).toBe("13.8 months");
  });

  it("handles CM <= 0: marks not_viable_price, hides break-even, still computes profit (Decision 21)", () => {
    const res = calculateFinance({
      ...BASE_DEMO_INPUTS,
      sellingPriceP: 380, // fee = 9.5, CM = -9.5 <= 0
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.value.contributionMargin).toBeCloseTo(-9.5, 9);
    expect(res.value.viabilityStatus).toBe("not_viable_price");
    expect(res.value.viabilityMessage).toBe(VIABILITY_MESSAGES.not_viable_price);
    expect(res.value.breakEvenOrders).toBeNull();
    expect(res.value.monthlyProfit).toBeLessThan(0);
  });

  it("handles CM > 0 with netPerOrder <= 0: marks not_viable_returns, hides break-even, still computes profit (Decision 21)", () => {
    const res = calculateFinance({
      ...BASE_DEMO_INPUTS,
      returnRate: 0.85,
      returnLossL: 140, // (0.15)*594.025 - (0.85)*140 = 89.10375 - 119 = -29.89625
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.value.contributionMargin).toBeGreaterThan(0);
    expect(res.value.netPerOrder).toBeLessThanOrEqual(0);
    expect(res.value.viabilityStatus).toBe("not_viable_returns");
    expect(res.value.viabilityMessage).toBe(VIABILITY_MESSAGES.not_viable_returns);
    expect(res.value.breakEvenOrders).toBeNull();
    expect(res.value.monthlyProfit).toBeLessThan(0);
  });

  it("ignores CPC when A = 0 and sets paidTraffic to 0 (Decision 22)", () => {
    const res = calculateFinance({
      ...BASE_DEMO_INPUTS,
      adSpendA: 0,
      cpc: 0, // ignored because adSpendA === 0
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.value.paidTraffic).toBe(0);
    expect(res.value.traffic).toBe(900);
    expect(res.value.orders0).toBeCloseTo(19.8, 9);
  });

  it("returns payback n/a when I = 0 (Decision 22)", () => {
    const res = calculateFinance({
      ...BASE_DEMO_INPUTS,
      startupOpeningInventoryInr: 0,
      startupPackagingInr: 0,
      startupWebsiteBrandingInr: 0,
      startupRegistrationLegalInr: 0,
      startupOtherInr: 0,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.value.initialInvestmentI).toBe(0);
    expect(res.value.paybackDisplayState).toBe("not_applicable");
    expect(res.value.paybackMonths).toBeNull();
    expect(res.value.breakEvenMonth).toBeNull();
    expect(formatPayback(res.value)).toBe(PAYBACK_NOT_APPLICABLE_MESSAGE);
  });

  it("gives Profit = -F - A when orders = 0 (Decision 22)", () => {
    const res = calculateFinance({
      ...BASE_DEMO_INPUTS,
      conversionRate: 0,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.value.orders0).toBe(0);
    expect(res.value.monthlyProfit).toBe(-48000);
    expect(
      computeProfit({
        orders: 0,
        sellingPriceP: 999,
        unitCostC: 380,
        feePct: 0.025,
        returnRate: 0.08,
        returnLossL: 140,
        fixedCostsF: 18000,
        adSpendA: 30000,
      }),
    ).toBe(-48000);
  });

  it("handles returnRate = 0 and returnRate = 1 with warning (Decision 23)", () => {
    const zeroReturns = calculateFinance({ ...BASE_DEMO_INPUTS, returnRate: 0 });
    expect(zeroReturns.ok).toBe(true);
    if (zeroReturns.ok) {
      expect(zeroReturns.value.netPerOrder).toBeCloseTo(zeroReturns.value.contributionMargin, 9);
      expect(zeroReturns.value.warnings).toEqual([]);
    }

    const fullReturns = calculateFinance({ ...BASE_DEMO_INPUTS, returnRate: 1 });
    expect(fullReturns.ok).toBe(true);
    if (fullReturns.ok) {
      expect(fullReturns.value.netPerOrder).toBeCloseTo(-140, 9);
      expect(fullReturns.value.viabilityStatus).toBe("not_viable_returns");
      expect(fullReturns.value.breakEvenOrders).toBeNull();
      expect(fullReturns.value.warnings).toContain(RETURN_RATE_FULL_WARNING);
      expect(fullReturns.value.monthlyProfit).toBeCloseTo(74.8 * -140 - 48000, 6);
    }
  });

  it("applies 1e-9 tolerance before ceil for breakEvenOrders and avoids -0 when F+A = 0 (Decision 13)", () => {
    // Choose F + A = 10 * netPerOrder + 1e-10 (exact boundary within tolerance)
    const exact10 = computeBreakEvenOrders({
      fixedCostsF: 5353.03 + 1e-10,
      adSpendA: 0,
      sellingPriceP: 999,
      unitCostC: 380,
      feePct: 0.025,
      returnRate: 0.08,
      returnLossL: 140,
    });
    expect(exact10).toBe(10);

    const zeroFixed = computeBreakEvenOrders({
      fixedCostsF: 0,
      adSpendA: 0,
      sellingPriceP: 999,
      unitCostC: 380,
      feePct: 0.025,
      returnRate: 0.08,
      returnLossL: 140,
    });
    expect(zeroFixed).toBe(0);
    expect(Object.is(zeroFixed, -0)).toBe(false);
  });

  it("rejects invalid inputs with field-level errors (Decisions 22 & 23)", () => {
    const cases: Array<[Partial<FinanceInputs>, keyof FinanceInputs]> = [
      [{ sellingPriceP: 0 }, "sellingPriceP"],
      [{ sellingPriceP: -100 }, "sellingPriceP"],
      [{ unitCostC: -1 }, "unitCostC"],
      [{ feePct: -0.01 }, "feePct"],
      [{ feePct: 1.01 }, "feePct"],
      [{ returnRate: -0.01 }, "returnRate"],
      [{ returnRate: 1.01 }, "returnRate"],
      [{ returnLossL: -1 }, "returnLossL"],
      [{ fixedCostsF: -1 }, "fixedCostsF"],
      [{ adSpendA: -1 }, "adSpendA"],
      [{ adSpendA: 100, cpc: 0 }, "cpc"],
      [{ adSpendA: 100, cpc: -5 }, "cpc"],
      [{ organicVisits: -1 }, "organicVisits"],
      [{ conversionRate: -0.01 }, "conversionRate"],
      [{ conversionRate: 1.01 }, "conversionRate"],
      [{ startupOpeningInventoryInr: -1 }, "startupOpeningInventoryInr"],
      [{ startupPackagingInr: -1 }, "startupPackagingInr"],
      [{ startupWebsiteBrandingInr: -1 }, "startupWebsiteBrandingInr"],
      [{ startupRegistrationLegalInr: -1 }, "startupRegistrationLegalInr"],
      [{ startupOtherInr: -1 }, "startupOtherInr"],
    ];

    for (const [override, expectedField] of cases) {
      const res = calculateFinance({ ...BASE_DEMO_INPUTS, ...override });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errors.some((e) => e.field === expectedField)).toBe(true);
      }
    }
  });

  it("formats INR, contribution margin %, probability %, and payback per Decision 14", () => {
    expect(formatInr(150000)).toBe("₹1,50,000");
    expect(formatInr(-7959.3356)).toBe("−₹7,959");
    expect(formatInr(-0.2)).toBe("₹0");
    expect(formatContributionMarginPct(594.025 / 999)).toBe("59.5%");
    expect(formatProbabilityPct(0.736)).toBe("74%");
  });
});
