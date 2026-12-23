import { describe, expect, it } from "vitest";

import fixture from "../tests/fixtures/excel-expected.json";
import { calculateFinance, type FinanceInputs } from "./finance";

interface ExcelExpectedCase {
  name: string;
  inputs: FinanceInputs;
  expected: {
    initialInvestmentI?: number;
    paidTraffic?: number;
    traffic?: number;
    orders0?: number;
    paymentFeePerUnit?: number;
    contributionMargin?: number;
    contributionMarginPct?: number;
    netPerOrder?: number;
    breakEvenOrders?: number | null;
    monthlyProfit?: number;
    paybackMonths?: number | null;
    breakEvenMonth?: number | null;
  };
}

const TOLERANCE_RATIO = 0.005; // ±0.5% per PRD.md FR-FIN AC
const cases = (fixture.cases ?? []) as ExcelExpectedCase[];

function expectWithinTolerance(actual: number | null, expected: number | null, label: string) {
  if (expected === null) {
    expect(actual, label).toBeNull();
    return;
  }
  expect(actual, label).not.toBeNull();
  const absActual = actual as number;
  const maxDelta = expected === 0 ? 1e-6 : Math.abs(expected) * TOLERANCE_RATIO;
  expect(
    Math.abs(absActual - expected),
    `${label}: actual=${absActual}, expected=${expected}`,
  ).toBeLessThanOrEqual(maxDelta);
}

describe("Excel reference comparison (docs/formulas-reference.xlsx, ±0.5%)", () => {
  it.skipIf(cases.length === 0)(
    "matches all human-supplied Excel golden cases within ±0.5%",
    () => {
      for (const tc of cases) {
        const res = calculateFinance(tc.inputs);
        expect(res.ok, `${tc.name} validation`).toBe(true);
        if (!res.ok) continue;

        const out = res.value;
        for (const [key, expVal] of Object.entries(tc.expected)) {
          const actualVal = out[key as keyof typeof out];
          expectWithinTolerance(actualVal as number | null, expVal ?? null, `${tc.name}.${key}`);
        }
      }
    },
  );
});
