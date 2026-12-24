import { DEMO_NUMERIC_INPUTS } from "@/content/demo";
import {
  validateFinanceInputs,
  type FinanceInputField,
  type FinanceInputs,
  type FinanceValidationError,
} from "./finance";

export type FinanceDraft = Record<FinanceInputField, string>;

export const FINANCE_INPUT_FIELDS: readonly FinanceInputField[] = [
  "sellingPriceP",
  "unitCostC",
  "feePct",
  "returnRate",
  "returnLossL",
  "fixedCostsF",
  "adSpendA",
  "cpc",
  "organicVisits",
  "conversionRate",
  "startupOpeningInventoryInr",
  "startupPackagingInr",
  "startupWebsiteBrandingInr",
  "startupRegistrationLegalInr",
  "startupOtherInr",
];

const PERCENT_FIELDS = new Set<FinanceInputField>(["feePct", "returnRate", "conversionRate"]);

export const EMPTY_FINANCE_DRAFT: FinanceDraft = {
  sellingPriceP: "",
  unitCostC: "",
  feePct: "",
  returnRate: "",
  returnLossL: "",
  fixedCostsF: "",
  adSpendA: "",
  cpc: "",
  organicVisits: "",
  conversionRate: "",
  startupOpeningInventoryInr: "",
  startupPackagingInr: "",
  startupWebsiteBrandingInr: "",
  startupRegistrationLegalInr: "",
  startupOtherInr: "",
};

/**
 * Extract only the 15 FinanceInputs fields from the Jaipur demo fixture.
 */
export function getDemoFinanceInputs(): FinanceInputs {
  return {
    sellingPriceP: DEMO_NUMERIC_INPUTS.sellingPriceP,
    unitCostC: DEMO_NUMERIC_INPUTS.unitCostC,
    feePct: DEMO_NUMERIC_INPUTS.feePct,
    returnRate: DEMO_NUMERIC_INPUTS.returnRate,
    returnLossL: DEMO_NUMERIC_INPUTS.returnLossL,
    fixedCostsF: DEMO_NUMERIC_INPUTS.fixedCostsF,
    adSpendA: DEMO_NUMERIC_INPUTS.adSpendA,
    cpc: DEMO_NUMERIC_INPUTS.cpc,
    organicVisits: DEMO_NUMERIC_INPUTS.organicVisits,
    conversionRate: DEMO_NUMERIC_INPUTS.conversionRate,
    startupOpeningInventoryInr: DEMO_NUMERIC_INPUTS.startupOpeningInventoryInr,
    startupPackagingInr: DEMO_NUMERIC_INPUTS.startupPackagingInr,
    startupWebsiteBrandingInr: DEMO_NUMERIC_INPUTS.startupWebsiteBrandingInr,
    startupRegistrationLegalInr: DEMO_NUMERIC_INPUTS.startupRegistrationLegalInr,
    startupOtherInr: DEMO_NUMERIC_INPUTS.startupOtherInr,
  };
}

/**
 * Convert typed FinanceInputs (decimals for percentages per Decision 11) into form strings.
 */
export function financeInputsToDraft(inputs: FinanceInputs): FinanceDraft {
  const draft = { ...EMPTY_FINANCE_DRAFT };
  for (const field of FINANCE_INPUT_FIELDS) {
    const raw = inputs[field];
    if (PERCENT_FIELDS.has(field)) {
      draft[field] = String(Number((raw * 100).toFixed(4)));
    } else {
      draft[field] = String(raw);
    }
  }
  return draft;
}

export function isDraftEmpty(draft: FinanceDraft): boolean {
  return FINANCE_INPUT_FIELDS.every((field) => draft[field].trim() === "");
}

/**
 * Parse a FinanceDraft into typed FinanceInputs and run finance.ts validation.
 * Keeps all percentage-decimal conversion out of React components (Decision 11).
 */
export function parseFinanceDraft(
  draft: FinanceDraft,
): { ok: true; inputs: FinanceInputs } | { ok: false; errors: FinanceValidationError[] } {
  const parseErrors: FinanceValidationError[] = [];
  const parsed: Record<FinanceInputField, number> = {
    sellingPriceP: Number.NaN,
    unitCostC: Number.NaN,
    feePct: Number.NaN,
    returnRate: Number.NaN,
    returnLossL: Number.NaN,
    fixedCostsF: Number.NaN,
    adSpendA: Number.NaN,
    cpc: Number.NaN,
    organicVisits: Number.NaN,
    conversionRate: Number.NaN,
    startupOpeningInventoryInr: Number.NaN,
    startupPackagingInr: Number.NaN,
    startupWebsiteBrandingInr: Number.NaN,
    startupRegistrationLegalInr: Number.NaN,
    startupOtherInr: Number.NaN,
  };

  for (const field of FINANCE_INPUT_FIELDS) {
    const raw = draft[field].trim();
    if (raw === "") {
      // Allow blank cpc when adSpendA === 0 (Decision 22).
      if (field === "cpc") {
        const adVal = Number(draft.adSpendA.trim());
        if (draft.adSpendA.trim() !== "" && Number.isFinite(adVal) && adVal === 0) {
          parsed.cpc = 0;
          continue;
        }
      }
      parseErrors.push({ field, code: "required", message: "Enter a number." });
      continue;
    }

    const num = Number(raw);
    if (!Number.isFinite(num)) {
      parseErrors.push({ field, code: "not_a_number", message: "Enter a valid number." });
      continue;
    }

    parsed[field] = PERCENT_FIELDS.has(field) ? num / 100 : num;
  }

  const invalidFields = new Set(parseErrors.map((e) => e.field));
  const domainErrors = validateFinanceInputs(parsed as FinanceInputs).filter(
    (err) => !invalidFields.has(err.field),
  );

  const allErrors = [...parseErrors, ...domainErrors];
  if (allErrors.length > 0) {
    return { ok: false, errors: allErrors };
  }

  return { ok: true, inputs: parsed as FinanceInputs };
}

/**
 * Safely hydrate a FinanceInputs object from Supabase JSONB without trusting unknown shapes.
 */
export function coerceStoredFinanceInputs(raw: unknown): FinanceInputs | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const candidate = {} as Record<FinanceInputField, number>;
  for (const field of FINANCE_INPUT_FIELDS) {
    const val = record[field];
    if (typeof val !== "number" || !Number.isFinite(val)) {
      return null;
    }
    candidate[field] = val;
  }
  return candidate as FinanceInputs;
}

export function formatOrderCount(orders: number): string {
  if (Math.abs(orders - Math.round(orders)) < 1e-6) {
    return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(Math.round(orders));
  }
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 }).format(orders);
}
