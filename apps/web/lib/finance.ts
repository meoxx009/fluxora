/**
 * FLUXORA Finance Planner — pure client-side math & validation.
 * Single source of truth governed by docs/formulas-spec.md §5 (Decisions 1–27) & §6.
 *
 * No I/O, no UI, no intermediate rounding (Decision 12).
 * Cash runway is excluded from MVP (Decision 2).
 */

export const BREAK_EVEN_TOLERANCE = 1e-9;

export const VIABILITY_MESSAGES = {
  not_viable_price: "Not viable at this price",
  not_viable_returns: "Not viable with these returns: returns wipe out the margin.",
} as const;

export const PAYBACK_NOT_REACHED_MESSAGE = "Not reached at this setup";
export const PAYBACK_NOT_APPLICABLE_MESSAGE = "n/a";
export const RETURN_RATE_FULL_WARNING = "Return rate is 100%: all orders are treated as returned.";

export type ViabilityStatus = "viable" | "not_viable_price" | "not_viable_returns";
export type PaybackDisplayState = "reached" | "not_reached" | "not_applicable";

export interface StartupBudgetBreakdown {
  openingInventory: number;
  packaging: number;
  websiteBranding: number;
  registrationLegal: number;
  other: number;
  total: number;
}

export interface FinanceInputs {
  sellingPriceP: number;
  unitCostC: number;
  feePct: number;
  returnRate: number;
  returnLossL: number;
  fixedCostsF: number;
  adSpendA: number;
  cpc: number;
  organicVisits: number;
  conversionRate: number;
  startupOpeningInventoryInr: number;
  startupPackagingInr: number;
  startupWebsiteBrandingInr: number;
  startupRegistrationLegalInr: number;
  startupOtherInr: number;
}

export interface FinanceOutputs {
  initialInvestmentI: number;
  paidTraffic: number;
  traffic: number;
  orders0: number;
  paymentFeePerUnit: number;
  contributionMargin: number;
  contributionMarginPct: number;
  netPerOrder: number;
  breakEvenOrders: number | null;
  monthlyProfit: number;
  paybackMonths: number | null;
  paybackDisplayState: PaybackDisplayState;
  breakEvenMonth: number | null;
  viabilityStatus: ViabilityStatus;
  viabilityMessage: string | null;
  startupBudgetBreakdown: StartupBudgetBreakdown;
  warnings: string[];
}

export type FinanceInputField = keyof FinanceInputs;

export interface FinanceValidationError {
  field: FinanceInputField;
  code: string;
  message: string;
}

export type FinanceResult =
  { ok: true; value: FinanceOutputs } | { ok: false; errors: FinanceValidationError[] };

export interface ProfitParams {
  orders: number;
  sellingPriceP: number;
  unitCostC: number;
  feePct: number;
  returnRate: number;
  returnLossL: number;
  fixedCostsF: number;
  adSpendA: number;
}

export interface UnitEconomics {
  paymentFeePerUnit: number;
  contributionMargin: number;
  contributionMarginPct: number;
  netPerOrder: number;
  viabilityStatus: ViabilityStatus;
  viabilityMessage: string | null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/**
 * Validate Finance Planner inputs per Decisions 22 and 23.
 * Note: When adSpendA === 0, cpc is ignored (Decision 22).
 */
export function validateFinanceInputs(inputs: FinanceInputs): FinanceValidationError[] {
  const errors: FinanceValidationError[] = [];

  const push = (field: FinanceInputField, code: string, message: string) => {
    errors.push({ field, code, message });
  };

  if (!isFiniteNumber(inputs.sellingPriceP) || inputs.sellingPriceP <= 0) {
    push("sellingPriceP", "invalid_price", "Selling price must be greater than 0.");
  }
  if (!isFiniteNumber(inputs.unitCostC) || inputs.unitCostC < 0) {
    push("unitCostC", "negative_cost", "Unit variable cost cannot be negative.");
  }
  if (!isFiniteNumber(inputs.feePct) || inputs.feePct < 0 || inputs.feePct > 1) {
    push("feePct", "invalid_fee_pct", "Payment fee must be between 0% and 100%.");
  }
  if (!isFiniteNumber(inputs.returnRate) || inputs.returnRate < 0 || inputs.returnRate > 1) {
    push("returnRate", "invalid_return_rate", "Return rate must be between 0% and 100%.");
  }
  if (!isFiniteNumber(inputs.returnLossL) || inputs.returnLossL < 0) {
    push("returnLossL", "negative_return_loss", "Return loss per order cannot be negative.");
  }
  if (!isFiniteNumber(inputs.fixedCostsF) || inputs.fixedCostsF < 0) {
    push("fixedCostsF", "negative_fixed_costs", "Fixed monthly costs cannot be negative.");
  }

  const adSpendValid = isFiniteNumber(inputs.adSpendA) && inputs.adSpendA >= 0;
  if (!adSpendValid) {
    push("adSpendA", "negative_ad_spend", "Monthly ad spend cannot be negative.");
  } else if (inputs.adSpendA > 0 && (!isFiniteNumber(inputs.cpc) || inputs.cpc <= 0)) {
    push("cpc", "invalid_cpc", "Cost per click must be greater than 0 when ad spend is above 0.");
  }

  if (!isFiniteNumber(inputs.organicVisits) || inputs.organicVisits < 0) {
    push("organicVisits", "negative_organic_visits", "Organic monthly visits cannot be negative.");
  }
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
  }

  const startupFields: Array<[FinanceInputField, string]> = [
    ["startupOpeningInventoryInr", "Opening inventory"],
    ["startupPackagingInr", "Packaging"],
    ["startupWebsiteBrandingInr", "Website and branding"],
    ["startupRegistrationLegalInr", "Registration and legal"],
    ["startupOtherInr", "Other one-time costs"],
  ];
  for (const [field, label] of startupFields) {
    const val = inputs[field];
    if (!isFiniteNumber(val) || val < 0) {
      push(field, "negative_startup_cost", `${label} cannot be negative.`);
    }
  }

  return errors;
}

/**
 * Shared unit economics helper used by both Finance Planner and Decision Simulator
 * (Decisions 1, 5, 7, 21).
 */
export function computeUnitEconomics(params: {
  sellingPriceP: number;
  unitCostC: number;
  feePct: number;
  returnRate: number;
  returnLossL: number;
}): UnitEconomics {
  const paymentFeePerUnit = params.sellingPriceP * params.feePct;
  const contributionMargin = params.sellingPriceP - params.unitCostC - paymentFeePerUnit;
  const contributionMarginPct = contributionMargin / params.sellingPriceP;
  const netPerOrder =
    (1 - params.returnRate) * contributionMargin - params.returnRate * params.returnLossL;

  let viabilityStatus: ViabilityStatus = "viable";
  let viabilityMessage: string | null = null;
  if (contributionMargin <= 0) {
    viabilityStatus = "not_viable_price";
    viabilityMessage = VIABILITY_MESSAGES.not_viable_price;
  } else if (netPerOrder <= 0) {
    viabilityStatus = "not_viable_returns";
    viabilityMessage = VIABILITY_MESSAGES.not_viable_returns;
  }

  return {
    paymentFeePerUnit,
    contributionMargin,
    contributionMarginPct,
    netPerOrder,
    viabilityStatus,
    viabilityMessage,
  };
}

/**
 * Single shared monthly profit equation (Decision 1).
 * Exported for apps/web/lib/simulator.ts so Finance and Simulator can never diverge.
 *
 *   Profit = Orders × (1 − r) × CM − Orders × r × L − F − A
 */
export function computeProfit(params: ProfitParams): number {
  const { contributionMargin } = computeUnitEconomics(params);
  const keptOrders = params.orders * (1 - params.returnRate);
  const returnedOrders = params.orders * params.returnRate;
  return (
    keptOrders * contributionMargin -
    returnedOrders * params.returnLossL -
    params.fixedCostsF -
    params.adSpendA
  );
}

/**
 * Shared break-even orders formula (Decisions 13, 18, 21).
 * Counts orders placed BEFORE returns, with 1e-9 tolerance before Math.ceil.
 * Returns null when CM <= 0 or netPerOrder <= 0.
 */
export function computeBreakEvenOrders(params: {
  fixedCostsF: number;
  adSpendA: number;
  sellingPriceP: number;
  unitCostC: number;
  feePct: number;
  returnRate: number;
  returnLossL: number;
}): number | null {
  const { viabilityStatus, netPerOrder } = computeUnitEconomics(params);
  if (viabilityStatus !== "viable") {
    return null;
  }
  const fixedTotal = params.fixedCostsF + params.adSpendA;
  if (fixedTotal === 0) {
    return 0;
  }
  return Math.max(0, Math.ceil(fixedTotal / netPerOrder - BREAK_EVEN_TOLERANCE));
}

/**
 * Main pure Finance Planner calculation (Decisions 1–27).
 * Never mutates inputs, never rounds intermediate values.
 */
export function calculateFinance(inputs: FinanceInputs): FinanceResult {
  const errors = validateFinanceInputs(inputs);
  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const openingInventory = inputs.startupOpeningInventoryInr;
  const packaging = inputs.startupPackagingInr;
  const websiteBranding = inputs.startupWebsiteBrandingInr;
  const registrationLegal = inputs.startupRegistrationLegalInr;
  const other = inputs.startupOtherInr;
  const initialInvestmentI =
    openingInventory + packaging + websiteBranding + registrationLegal + other;

  const paidTraffic = inputs.adSpendA > 0 ? inputs.adSpendA / inputs.cpc : 0;
  const traffic = paidTraffic + inputs.organicVisits;
  const orders0 = traffic * inputs.conversionRate;

  const unit = computeUnitEconomics({
    sellingPriceP: inputs.sellingPriceP,
    unitCostC: inputs.unitCostC,
    feePct: inputs.feePct,
    returnRate: inputs.returnRate,
    returnLossL: inputs.returnLossL,
  });

  const monthlyProfit = computeProfit({
    orders: orders0,
    sellingPriceP: inputs.sellingPriceP,
    unitCostC: inputs.unitCostC,
    feePct: inputs.feePct,
    returnRate: inputs.returnRate,
    returnLossL: inputs.returnLossL,
    fixedCostsF: inputs.fixedCostsF,
    adSpendA: inputs.adSpendA,
  });

  const breakEvenOrders =
    unit.viabilityStatus === "viable"
      ? inputs.fixedCostsF + inputs.adSpendA === 0
        ? 0
        : Math.max(
            0,
            Math.ceil(
              (inputs.fixedCostsF + inputs.adSpendA) / unit.netPerOrder - BREAK_EVEN_TOLERANCE,
            ),
          )
      : null;

  // Decision 22: I = 0 shows payback "n/a". Decision 3: MonthlyProfit <= 0 shows "Not reached at this setup".
  let paybackMonths: number | null = null;
  let paybackDisplayState: PaybackDisplayState;
  let breakEvenMonth: number | null = null;

  if (initialInvestmentI === 0) {
    paybackDisplayState = "not_applicable";
  } else if (monthlyProfit <= 0) {
    paybackDisplayState = "not_reached";
  } else {
    paybackMonths = initialInvestmentI / monthlyProfit;
    paybackDisplayState = "reached";
    breakEvenMonth = Math.ceil(paybackMonths);
  }

  const warnings: string[] = [];
  if (inputs.returnRate === 1) {
    warnings.push(RETURN_RATE_FULL_WARNING);
  }

  return {
    ok: true,
    value: {
      initialInvestmentI,
      paidTraffic,
      traffic,
      orders0,
      paymentFeePerUnit: unit.paymentFeePerUnit,
      contributionMargin: unit.contributionMargin,
      contributionMarginPct: unit.contributionMarginPct,
      netPerOrder: unit.netPerOrder,
      breakEvenOrders,
      monthlyProfit,
      paybackMonths,
      paybackDisplayState,
      breakEvenMonth,
      viabilityStatus: unit.viabilityStatus,
      viabilityMessage: unit.viabilityMessage,
      startupBudgetBreakdown: {
        openingInventory,
        packaging,
        websiteBranding,
        registrationLegal,
        other,
        total: initialInvestmentI,
      },
      warnings,
    },
  };
}

/* ---------------------------------------------------------------------------
 * Display formatters (Decision 14 — rounding only for display)
 * --------------------------------------------------------------------------- */

const INR_DISPLAY = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

export function formatInr(value: number): string {
  const rounded = Math.round(value);
  const normalized = Object.is(rounded, -0) ? 0 : rounded;
  if (normalized < 0) {
    return `−₹${INR_DISPLAY.format(Math.abs(normalized))}`;
  }
  return `₹${INR_DISPLAY.format(normalized)}`;
}

export function formatContributionMarginPct(decimal: number): string {
  const pct = decimal * 100;
  const normalized = Math.abs(pct) < 0.05 ? 0 : pct;
  return `${normalized.toFixed(1)}%`;
}

export function formatProbabilityPct(decimal: number): string {
  const rounded = Math.round(decimal * 100);
  const normalized = Object.is(rounded, -0) ? 0 : rounded;
  return `${normalized}%`;
}

export function formatPayback(
  outputs: Pick<FinanceOutputs, "paybackDisplayState" | "paybackMonths">,
): string {
  if (outputs.paybackDisplayState === "not_applicable") {
    return PAYBACK_NOT_APPLICABLE_MESSAGE;
  }
  if (outputs.paybackDisplayState === "not_reached" || outputs.paybackMonths === null) {
    return PAYBACK_NOT_REACHED_MESSAGE;
  }
  return `${outputs.paybackMonths.toFixed(1)} months`;
}

export interface FinanceChartBar {
  key: "contribution" | "operating_costs" | "monthly_profit";
  label: string;
  value: number;
  formattedValue: string;
  tone: "positive" | "cost" | "loss";
}

/**
 * Pure chart data builder so UI chart components contain zero financial arithmetic.
 */
export function buildFinanceChartBars(
  inputs: Pick<FinanceInputs, "fixedCostsF" | "adSpendA">,
  outputs: Pick<FinanceOutputs, "orders0" | "netPerOrder" | "monthlyProfit">,
): FinanceChartBar[] {
  const netContribution = outputs.orders0 * outputs.netPerOrder;
  const operatingCosts = -(inputs.fixedCostsF + inputs.adSpendA);
  const profit = outputs.monthlyProfit;

  return [
    {
      key: "contribution",
      label: "Order contribution",
      value: netContribution,
      formattedValue: formatInr(netContribution),
      tone: netContribution < 0 ? "loss" : "positive",
    },
    {
      key: "operating_costs",
      label: "Fixed + ad spend",
      value: operatingCosts,
      formattedValue: formatInr(operatingCosts),
      tone: "cost",
    },
    {
      key: "monthly_profit",
      label: profit < 0 ? "Monthly loss" : "Monthly profit",
      value: profit,
      formattedValue: formatInr(profit),
      tone: profit < 0 ? "loss" : "positive",
    },
  ];
}
