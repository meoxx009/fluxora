/**
 * FLUXORA Phase 3 — Intelligent Stage-Aware Business Overview Dashboard Engine.
 *
 * Honesty & single-source rules:
 * - Zero duplicated math: delegates all financial calculations to `finance.ts` & `category-finance.ts`.
 * - Zero fabricated historical revenue, profit, customer growth, or market demand.
 * - Opening a route NEVER marks a module completed; status comes strictly from persisted records.
 * - Every KPI and chart point carries clear provenance (`live`, `cached`, `sample`, `assumption`, `unavailable`).
 */

import {
  getCategoryById,
  getCityById,
  type BusinessCategoryId,
  type BusinessStageId,
  type MpCityId,
} from "./business-foundation";
import {
  buildBreakEvenSeries,
  buildRevenueVsExpensesData,
  buildScenarioComparisonData,
  calculateCategoryMetrics,
  computeFinancialLevers,
  getDefaultCategoryValues,
  type BreakEvenPoint,
  type CostBreakdownPoint,
  type FinancialLeverRecommendation,
  type RevenueVsExpensePoint,
  type ScenarioComparisonPoint,
} from "./category-finance";
import { calculateFinance, formatInr, type FinanceInputs, type FinanceOutputs } from "./finance";
import { formatDurationLabel } from "./business-selectors";
import { countMatchingSuppliers, type SupplierIndexEntry } from "./stage-radar";

export type DashboardProvenance =
  "live" | "cached" | "sample" | "assumption" | "saved" | "unavailable";

export type ModuleStatus = "not_started" | "in_progress" | "completed" | "needs_attention";

export type ModuleSlugKey = "radar" | "finance" | "simulator" | "legal" | "suppliers" | "blueprint";

export type OngoingHealthStatus = "profitable" | "break_even" | "loss_making" | "insufficient_data";

export interface SavedMonthlySnapshot {
  period: string; // e.g. "2026-10"
  revenue: number;
  expenses: number;
  profit: number;
  customers?: number | null;
}

export interface OngoingActualsInput {
  monthlyRevenue?: number | null;
  monthlyExpenses?: number | null;
  activeCustomers?: number | null;
  monthlySales?: number | null;
  inventoryNote?: string | null;
  history?: readonly SavedMonthlySnapshot[];
}

export interface DashboardIdeaSummary {
  id: string;
  title: string;
  businessType: string;
  city: string;
  district?: string | null;
  budgetInr: number;
  categoryId?: BusinessCategoryId | null;
  cityId?: MpCityId | null;
  businessStage?: BusinessStageId | null;
  durationMonths?: number | null;
  isSample?: boolean;
  updatedAt?: string | null;
}

export interface DashboardSnapshotInput {
  idea: DashboardIdeaSummary;
  basePath: string;
  financeInputs: FinanceInputs | null;
  financeUpdatedAt?: string | null;
  simulation: {
    id: string;
    name: string;
    createdAt: string;
    p10: number;
    p50: number;
    p90: number;
    probProfitPositive?: number | null;
  } | null;
  radar: {
    hasRun: boolean;
    createdAt?: string | null;
    nicheCount: number;
    topScore?: number | null;
    topTitle?: string | null;
    trendsFetchedAt?: string | null;
  };
  legal: {
    rulesTotal: number;
    rulesDone: number;
    conditionsAnswered: number;
  };
  suppliers: {
    shortlistedCount: number;
    directoryTotal: number;
    supplierIndex?: readonly SupplierIndexEntry[];
  };
  ongoingActuals?: OngoingActualsInput | null;
}

export interface DashboardKpiCard {
  id: string;
  label: string;
  value: string;
  sublabel: string;
  provenance: DashboardProvenance;
}

export interface ModuleProgressItem {
  slug: ModuleSlugKey;
  label: string;
  href: string;
  status: ModuleStatus;
  statusLabel: string;
  reason: string;
}

export interface RecommendedActionItem {
  id: string;
  title: string;
  description: string;
  href: string;
  moduleSlug: ModuleSlugKey;
  priority: "high" | "medium" | "low";
}

export interface StartupCostItem {
  name: string;
  amount: number;
  provenance: "saved" | "assumption";
}

export interface BudgetAllocationPoint {
  name: string;
  amount: number;
}

export interface ValidationProgressPoint {
  name: string;
  count: number;
  status: ModuleStatus;
}

export interface DashboardHealthSummary {
  status: OngoingHealthStatus;
  label: string;
  formulaNote: string;
  netProfit: number | null;
  marginPct: number | null;
}

export interface CategoryFocusHighlights {
  categoryId: BusinessCategoryId | null;
  categoryName: string;
  keyFields: string[];
  focusAreas: string[];
  riskThemes: string[];
  offerings: string[];
}

export interface RecentActivityItem {
  id: string;
  label: string;
  detail: string;
  timestamp: string;
}

export interface BusinessDashboardModel {
  header: {
    id: string;
    title: string;
    categoryName: string;
    cityLabel: string;
    district: string | null;
    stage: BusinessStageId;
    stageLabel: "IDEA" | "PLANNING" | "ONGOING";
    budgetInr: number;
    durationLabel: string | null;
    updatedAt: string | null;
    isSample: boolean;
  };
  recentActivity: RecentActivityItem[];
  kpis: DashboardKpiCard[];
  budgetFit: "fits_budget" | "stretch" | "above_budget";
  startupCosts: StartupCostItem[];
  totalStartupCostInr: number;
  startupCostProvenance: DashboardProvenance;
  financeOutputs: FinanceOutputs | null;
  financeProvenance: DashboardProvenance;
  simulationOutOfDate: boolean;
  matchedSupplierCount: number;
  health: DashboardHealthSummary;
  launchReadiness: {
    pct: number;
    completedModules: number;
    totalModules: number;
    supplierReady: boolean;
    legalReady: boolean;
    pricingReady: boolean;
    financeReady: boolean;
  };
  moduleStatuses: ModuleProgressItem[];
  recommendedActions: RecommendedActionItem[];
  levers: FinancialLeverRecommendation[];
  categoryHighlights: CategoryFocusHighlights;
  charts: {
    budgetAllocation: BudgetAllocationPoint[];
    costBreakdown: CostBreakdownPoint[];
    validationProgress: ValidationProgressPoint[];
    revenueVsExpenses: RevenueVsExpensePoint[];
    breakEvenSeries: BreakEvenPoint[];
    breakEvenOrders: number | null;
    scenarioComparison: ScenarioComparisonPoint[];
    historicalSeries: SavedMonthlySnapshot[];
    hasHistoricalTrend: boolean;
  };
  opportunitySnapshot: {
    trendsStatus: DashboardProvenance;
    trendsNote: string;
    competitionStatus: DashboardProvenance;
    competitionNote: string;
    supplierNote: string;
    supplierStatus: DashboardProvenance;
  };
  aiContext: Record<string, unknown>;
}

const STATUS_LABELS: Record<ModuleStatus, string> = {
  not_started: "Not Started",
  in_progress: "In Progress",
  completed: "Completed",
  needs_attention: "Needs Attention",
};

function cleanBasePath(basePath: string): string {
  return basePath.replace(/\/+$/, "");
}

function resolveStage(stage?: BusinessStageId | null): BusinessStageId {
  if (stage === "planning" || stage === "ongoing") return stage;
  return "idea";
}

function computeBudgetFit(
  budgetInr: number,
  setupCostInr: number,
): "fits_budget" | "stretch" | "above_budget" {
  if (budgetInr >= setupCostInr) return "fits_budget";
  if (budgetInr >= setupCostInr * 0.7) return "stretch";
  return "above_budget";
}

function budgetFitLabel(fit: "fits_budget" | "stretch" | "above_budget"): string {
  if (fit === "fits_budget") return "Fits budget";
  if (fit === "stretch") return "Stretch fit";
  return "Above budget";
}

export function buildStartupCostBreakdown(
  financeInputs: FinanceInputs | null,
  categoryId?: BusinessCategoryId | null,
): { items: StartupCostItem[]; total: number; provenance: "saved" | "assumption" } {
  if (financeInputs) {
    const items: StartupCostItem[] = [
      {
        name: "Opening inventory",
        amount: Math.round(financeInputs.startupOpeningInventoryInr),
        provenance: "saved",
      },
      {
        name: "Packaging",
        amount: Math.round(financeInputs.startupPackagingInr),
        provenance: "saved",
      },
      {
        name: "Website & branding",
        amount: Math.round(financeInputs.startupWebsiteBrandingInr),
        provenance: "saved",
      },
      {
        name: "Registration & legal",
        amount: Math.round(financeInputs.startupRegistrationLegalInr),
        provenance: "saved",
      },
      {
        name: "Other setup",
        amount: Math.round(financeInputs.startupOtherInr),
        provenance: "saved",
      },
    ];
    return {
      items,
      total: items.reduce((sum, item) => sum + item.amount, 0),
      provenance: "saved",
    };
  }

  const resolvedCat: BusinessCategoryId = categoryId ?? "snacks_cafes";
  const defaults = getDefaultCategoryValues(resolvedCat);
  const calc = calculateCategoryMetrics(resolvedCat, defaults);
  if (calc.ok) {
    const fi = calc.value.financeInputs;
    const items: StartupCostItem[] = [
      {
        name: "Initial inventory",
        amount: Math.round(fi.startupOpeningInventoryInr),
        provenance: "assumption",
      },
      {
        name: "Packaging / setup",
        amount: Math.round(fi.startupPackagingInr),
        provenance: "assumption",
      },
      {
        name: "Branding / digital",
        amount: Math.round(fi.startupWebsiteBrandingInr),
        provenance: "assumption",
      },
      {
        name: "Registration & legal",
        amount: Math.round(fi.startupRegistrationLegalInr),
        provenance: "assumption",
      },
      {
        name: "Equipment & other",
        amount: Math.round(fi.startupOtherInr),
        provenance: "assumption",
      },
    ];
    return {
      items,
      total: items.reduce((sum, item) => sum + item.amount, 0),
      provenance: "assumption",
    };
  }

  return { items: [], total: 0, provenance: "assumption" };
}

export function evaluateModuleCompletion(
  snapshot: DashboardSnapshotInput,
  financeOutputs: FinanceOutputs | null,
  simulationOutOfDate: boolean,
): ModuleProgressItem[] {
  const base = cleanBasePath(snapshot.basePath);

  // 1. Opportunity Radar
  let radarStatus: ModuleStatus = "not_started";
  let radarReason = "No Radar run saved yet.";
  if (snapshot.radar.hasRun && snapshot.radar.nicheCount > 0) {
    radarStatus = "completed";
    radarReason = `Evaluated ${snapshot.radar.nicheCount} curated niche(s).`;
  } else if (snapshot.radar.hasRun) {
    radarStatus = "in_progress";
    radarReason = "Radar checked; no curated niches available to rank yet.";
  }

  // 2. Finance Planner
  let financeStatus: ModuleStatus = "not_started";
  let financeReason = "Save unit economics and startup costs in Finance Planner.";
  if (snapshot.financeInputs && financeOutputs) {
    if (financeOutputs.contributionMargin <= 0) {
      financeStatus = "needs_attention";
      financeReason = "Contribution margin is non-positive — review pricing or unit cost.";
    } else if (financeOutputs.monthlyProfit < 0) {
      financeStatus = "needs_attention";
      financeReason = "Projected monthly profit is negative under saved assumptions.";
    } else {
      financeStatus = "completed";
      financeReason = "Saved inputs produce valid unit economics and profit projection.";
    }
  } else if (snapshot.financeInputs) {
    financeStatus = "in_progress";
    financeReason = "Inputs saved; check values for validation issues.";
  }

  // 3. Decision Simulator
  let simStatus: ModuleStatus = "not_started";
  let simReason = "Run Monte Carlo stress test after saving Finance inputs.";
  if (snapshot.simulation && simulationOutOfDate) {
    simStatus = "needs_attention";
    simReason = "Out of date — Finance inputs changed after this simulation was saved.";
  } else if (snapshot.simulation) {
    simStatus = "completed";
    simReason = `Saved scenario "${snapshot.simulation.name}".`;
  }

  // 4. Legal & Compliance
  let legalStatus: ModuleStatus = "not_started";
  let legalReason = "Answer applicability questions and track required filings.";
  if (snapshot.legal.rulesTotal > 0 && snapshot.legal.rulesDone >= snapshot.legal.rulesTotal) {
    legalStatus = "completed";
    legalReason = `All ${snapshot.legal.rulesTotal} tracked rule(s) marked done.`;
  } else if (snapshot.legal.rulesDone > 0 || snapshot.legal.conditionsAnswered > 0) {
    legalStatus = "in_progress";
    legalReason = `${snapshot.legal.rulesDone}/${snapshot.legal.rulesTotal || "?"} rules done · ${snapshot.legal.conditionsAnswered} condition(s) answered.`;
  }

  // 5. Suppliers
  let supStatus: ModuleStatus = "not_started";
  let supReason =
    snapshot.suppliers.directoryTotal === 0
      ? "Browse public-source directory once populated."
      : "Shortlist at least one supplier to compare quotes.";
  if (snapshot.suppliers.shortlistedCount > 0) {
    supStatus = "completed";
    supReason = `${snapshot.suppliers.shortlistedCount} supplier(s) shortlisted for quotes.`;
  }

  // 6. Business Blueprint (honest: DB does not track PDF download events)
  let bpStatus: ModuleStatus = "not_started";
  let bpReason = "Complete Finance and Simulator first to build a complete Blueprint.";
  if (financeStatus === "completed" && simStatus === "completed") {
    bpStatus = "completed";
    bpReason = "Core saved data ready for Business Blueprint PDF export.";
  } else if (snapshot.financeInputs || snapshot.simulation || snapshot.radar.hasRun) {
    bpStatus = "in_progress";
    bpReason = "Partial data saved — missing modules will show 'Not done yet'.";
  }

  return [
    {
      slug: "radar",
      label: "Opportunity Radar",
      href: `${base}/radar`,
      status: radarStatus,
      statusLabel: STATUS_LABELS[radarStatus],
      reason: radarReason,
    },
    {
      slug: "finance",
      label: "Finance Planner",
      href: `${base}/finance`,
      status: financeStatus,
      statusLabel: STATUS_LABELS[financeStatus],
      reason: financeReason,
    },
    {
      slug: "simulator",
      label: "Decision Simulator",
      href: `${base}/simulator`,
      status: simStatus,
      statusLabel: STATUS_LABELS[simStatus],
      reason: simReason,
    },
    {
      slug: "legal",
      label: "Legal & Compliance",
      href: `${base}/legal`,
      status: legalStatus,
      statusLabel: STATUS_LABELS[legalStatus],
      reason: legalReason,
    },
    {
      slug: "suppliers",
      label: "Suppliers",
      href: `${base}/suppliers`,
      status: supStatus,
      statusLabel: STATUS_LABELS[supStatus],
      reason: supReason,
    },
    {
      slug: "blueprint",
      label: "Business Blueprint",
      href: `${base}/blueprint`,
      status: bpStatus,
      statusLabel: STATUS_LABELS[bpStatus],
      reason: bpReason,
    },
  ];
}

export function buildDashboardHealth(actuals?: OngoingActualsInput | null): DashboardHealthSummary {
  const rev = actuals?.monthlyRevenue;
  const exp = actuals?.monthlyExpenses;
  if (
    typeof rev !== "number" ||
    !Number.isFinite(rev) ||
    typeof exp !== "number" ||
    !Number.isFinite(exp)
  ) {
    return {
      status: "insufficient_data",
      label: "Insufficient data",
      formulaNote:
        "Health = actual monthly revenue − actual monthly expenses. Enter both figures to evaluate.",
      netProfit: null,
      marginPct: null,
    };
  }

  const netProfit = rev - exp;
  const marginPct = rev > 0 ? (netProfit / rev) * 100 : null;
  if (netProfit > 0) {
    return {
      status: "profitable",
      label: "Profitable",
      formulaNote: "Actual monthly revenue exceeds actual monthly expenses.",
      netProfit,
      marginPct,
    };
  }
  if (netProfit === 0) {
    return {
      status: "break_even",
      label: "Break-even",
      formulaNote: "Actual monthly revenue equals actual monthly expenses (net profit = ₹0).",
      netProfit,
      marginPct,
    };
  }
  return {
    status: "loss_making",
    label: "Loss-making",
    formulaNote: "Actual monthly expenses exceed actual monthly revenue.",
    netProfit,
    marginPct,
  };
}

export function buildRecommendedActions(
  stage: BusinessStageId,
  basePath: string,
  modules: readonly ModuleProgressItem[],
  health: DashboardHealthSummary,
  simulationOutOfDate: boolean,
): RecommendedActionItem[] {
  const base = cleanBasePath(basePath);
  const bySlug = new Map(modules.map((m) => [m.slug, m]));
  const items: RecommendedActionItem[] = [];
  const push = (item: RecommendedActionItem) => {
    if (!items.some((existing) => existing.id === item.id)) {
      items.push(item);
    }
  };

  if (stage === "idea") {
    if (bySlug.get("radar")?.status !== "completed") {
      push({
        id: "validate-radar",
        title: "Validate your business idea",
        description: "Compare city signals, budget fit, and discovery options in Radar.",
        href: `${base}/radar`,
        moduleSlug: "radar",
        priority: "high",
      });
    }
    if (bySlug.get("finance")?.status !== "completed") {
      push({
        id: "review-finance-idea",
        title: "Review your investment assumptions",
        description: "Replace sample startup and pricing inputs with real local quotes.",
        href: `${base}/finance`,
        moduleSlug: "finance",
        priority: "high",
      });
    }
    if (bySlug.get("suppliers")?.status !== "completed") {
      push({
        id: "compare-suppliers-idea",
        title: "Compare suppliers early",
        description: "Shortlist local vendors to ground your real setup cost estimate.",
        href: `${base}/suppliers`,
        moduleSlug: "suppliers",
        priority: "medium",
      });
    }
    if (bySlug.get("legal")?.status !== "completed") {
      push({
        id: "check-legal-idea",
        title: "Check applicable legal requirements",
        description: "Review mandatory India and MP registrations before spending capital.",
        href: `${base}/legal`,
        moduleSlug: "legal",
        priority: "medium",
      });
    }
    push({
      id: "stress-test-idea",
      title: "Stress-test profit scenarios",
      description: "Test worst, likely, and best cases in Decision Simulator.",
      href: `${base}/simulator`,
      moduleSlug: "simulator",
      priority: "low",
    });
  } else if (stage === "planning") {
    if (bySlug.get("finance")?.status === "needs_attention") {
      push({
        id: "fix-margin-planning",
        title: "Improve contribution margin",
        description: "Your saved assumptions show non-positive margin or monthly loss.",
        href: `${base}/finance`,
        moduleSlug: "finance",
        priority: "high",
      });
    } else if (bySlug.get("finance")?.status !== "completed") {
      push({
        id: "finalize-finance-planning",
        title: "Finalize launch cost & pricing plan",
        description: "Save complete setup, operating, and unit cost inputs before launch.",
        href: `${base}/finance`,
        moduleSlug: "finance",
        priority: "high",
      });
    }
    if (simulationOutOfDate || bySlug.get("simulator")?.status !== "completed") {
      push({
        id: "run-sim-planning",
        title: simulationOutOfDate ? "Re-run outdated simulation" : "Test break-even scenarios",
        description: "Verify downside risk with your latest saved Finance inputs.",
        href: `${base}/simulator`,
        moduleSlug: "simulator",
        priority: "high",
      });
    }
    if (bySlug.get("suppliers")?.status !== "completed") {
      push({
        id: "lock-suppliers-planning",
        title: "Shortlist launch suppliers",
        description: "Compare MOQ, pricing, and public listings for your city.",
        href: `${base}/suppliers`,
        moduleSlug: "suppliers",
        priority: "medium",
      });
    }
    if (bySlug.get("legal")?.status !== "completed") {
      push({
        id: "complete-legal-planning",
        title: "Complete applicable legal requirements",
        description: "Tick off registrations before opening doors or accepting orders.",
        href: `${base}/legal`,
        moduleSlug: "legal",
        priority: "medium",
      });
    }
    push({
      id: "export-blueprint-planning",
      title: "Generate your Business Blueprint",
      description: "Bundle saved assumptions, scenarios, legal, and suppliers into PDF.",
      href: `${base}/blueprint`,
      moduleSlug: "blueprint",
      priority: "low",
    });
  } else {
    // ONGOING stage
    if (health.status === "loss_making") {
      push({
        id: "recover-loss-ongoing",
        title: "Review high-cost & margin levers",
        description: "Your operating figures show a loss — test pricing and cost cuts now.",
        href: `${base}/finance`,
        moduleSlug: "finance",
        priority: "high",
      });
      push({
        id: "stage-radar-loss",
        title: "Run loss-recovery analysis",
        description: "Enter actual revenue, costs, and waste notes for grounded levers.",
        href: `${base}/radar`,
        moduleSlug: "radar",
        priority: "high",
      });
    } else if (health.status === "insufficient_data") {
      push({
        id: "enter-actuals-ongoing",
        title: "Record actual monthly revenue & expenses",
        description: "Add real operating figures in Stage Radar or Finance to assess health.",
        href: `${base}/radar`,
        moduleSlug: "radar",
        priority: "high",
      });
    } else {
      push({
        id: "grow-profit-ongoing",
        title: "Evaluate growth & margin opportunities",
        description: "Test price, retention, and capacity adjustments in Finance Planner.",
        href: `${base}/finance`,
        moduleSlug: "finance",
        priority: "high",
      });
    }
    if (bySlug.get("suppliers")?.status !== "completed") {
      push({
        id: "optimize-suppliers-ongoing",
        title: "Benchmark supplier pricing",
        description: "Shortlist alternate local suppliers to reduce raw material cost.",
        href: `${base}/suppliers`,
        moduleSlug: "suppliers",
        priority: "medium",
      });
    }
    if (bySlug.get("simulator")?.status !== "completed" || simulationOutOfDate) {
      push({
        id: "simulate-ongoing",
        title: "Stress-test pricing or cost changes",
        description: "Check profit downside before adjusting prices or ad spend.",
        href: `${base}/simulator`,
        moduleSlug: "simulator",
        priority: "medium",
      });
    }
    if (bySlug.get("legal")?.status !== "completed") {
      push({
        id: "audit-legal-ongoing",
        title: "Audit ongoing compliance status",
        description: "Verify required registrations and renewals remain complete.",
        href: `${base}/legal`,
        moduleSlug: "legal",
        priority: "low",
      });
    }
    push({
      id: "update-blueprint-ongoing",
      title: "Generate updated Business Blueprint",
      description: "Export a snapshot of current financials, risks, and action items.",
      href: `${base}/blueprint`,
      moduleSlug: "blueprint",
      priority: "low",
    });
  }

  return items.slice(0, 5);
}

export function buildCategoryFocusHighlights(
  categoryId?: BusinessCategoryId | null,
  fallbackName?: string,
): CategoryFocusHighlights {
  const cat = getCategoryById(categoryId);
  if (!cat) {
    return {
      categoryId: null,
      categoryName: fallbackName || "General business",
      keyFields: ["sellingPriceP", "unitCostC", "fixedCostsF"],
      focusAreas: ["Unit economics", "Customer demand validation", "Compliance readiness"],
      riskThemes: ["Unvalidated demand", "Underestimated operating costs"],
      offerings: [],
    };
  }
  return {
    categoryId: cat.id,
    categoryName: cat.name,
    keyFields: [...cat.financial_input_fields],
    focusAreas: [...cat.ai_config.focus_areas],
    riskThemes: [...cat.ai_config.risk_themes],
    offerings: [...cat.subcategories],
  };
}

export function buildBusinessDashboardModel(
  snapshot: DashboardSnapshotInput,
): BusinessDashboardModel {
  const stage = resolveStage(snapshot.idea.businessStage);
  const category = getCategoryById(snapshot.idea.categoryId);
  const city = getCityById(snapshot.idea.cityId);

  const cityLabel = city ? `${city.name}, ${city.state}` : snapshot.idea.city;
  const district = snapshot.idea.district ?? city?.district ?? null;

  const startup = buildStartupCostBreakdown(snapshot.financeInputs, snapshot.idea.categoryId);
  const startupProvenance: DashboardProvenance = snapshot.idea.isSample
    ? "sample"
    : startup.provenance;
  const budgetFit = computeBudgetFit(snapshot.idea.budgetInr, startup.total);

  const finCalc = snapshot.financeInputs ? calculateFinance(snapshot.financeInputs) : null;
  const financeOutputs = finCalc && finCalc.ok ? finCalc.value : null;

  const fallbackCatId: BusinessCategoryId = snapshot.idea.categoryId ?? "snacks_cafes";
  const sampleCalc = !financeOutputs
    ? calculateCategoryMetrics(fallbackCatId, getDefaultCategoryValues(fallbackCatId))
    : null;
  const effectiveFinanceInputs =
    snapshot.financeInputs ?? (sampleCalc && sampleCalc.ok ? sampleCalc.value.financeInputs : null);
  const effectiveFinanceOutputs =
    financeOutputs ?? (sampleCalc && sampleCalc.ok ? sampleCalc.value.financeOutputs : null);
  const financeProvenance: DashboardProvenance = snapshot.idea.isSample
    ? "sample"
    : financeOutputs
      ? "saved"
      : sampleCalc && sampleCalc.ok
        ? "assumption"
        : "unavailable";

  const simulationOutOfDate = Boolean(
    snapshot.financeInputs &&
    snapshot.financeUpdatedAt &&
    snapshot.simulation?.createdAt &&
    new Date(snapshot.financeUpdatedAt).getTime() >
      new Date(snapshot.simulation.createdAt).getTime(),
  );

  const moduleStatuses = evaluateModuleCompletion(snapshot, financeOutputs, simulationOutOfDate);
  const completedModules = moduleStatuses.filter((m) => m.status === "completed").length;
  const totalModules = moduleStatuses.length;
  const validationPct = Math.round((completedModules / totalModules) * 100);

  const matchedSupplierCount = countMatchingSuppliers(
    snapshot.suppliers.supplierIndex ?? [],
    snapshot.idea.categoryId ?? null,
    snapshot.idea.cityId ?? null,
  );

  const health = buildDashboardHealth(snapshot.ongoingActuals);
  const recommendedActions = buildRecommendedActions(
    stage,
    snapshot.basePath,
    moduleStatuses,
    health,
    simulationOutOfDate,
  );
  const levers = effectiveFinanceInputs ? computeFinancialLevers(effectiveFinanceInputs) : [];
  const categoryHighlights = buildCategoryFocusHighlights(
    snapshot.idea.categoryId,
    snapshot.idea.businessType,
  );

  // Build strict stage-specific 4 KPI cards (NO historical revenue/profit for IDEA!)
  const estRevenue =
    effectiveFinanceInputs && effectiveFinanceOutputs
      ? Math.round(
          effectiveFinanceOutputs.orders0 *
            effectiveFinanceInputs.sellingPriceP *
            (1 - effectiveFinanceInputs.returnRate),
        )
      : 0;
  const estVariableCosts =
    effectiveFinanceInputs && effectiveFinanceOutputs
      ? Math.round(
          effectiveFinanceOutputs.orders0 *
            (1 - effectiveFinanceInputs.returnRate) *
            (effectiveFinanceInputs.unitCostC + effectiveFinanceOutputs.paymentFeePerUnit) +
            effectiveFinanceOutputs.orders0 *
              effectiveFinanceInputs.returnRate *
              effectiveFinanceInputs.returnLossL,
        )
      : 0;
  const estExpenses =
    effectiveFinanceInputs && effectiveFinanceOutputs
      ? Math.round(
          effectiveFinanceInputs.fixedCostsF + effectiveFinanceInputs.adSpendA + estVariableCosts,
        )
      : 0;
  const estBreakEven = effectiveFinanceOutputs ? effectiveFinanceOutputs.breakEvenOrders : null;

  let kpis: DashboardKpiCard[];
  if (stage === "idea") {
    kpis = [
      {
        id: "initial_budget",
        label: "Initial Budget",
        value: formatInr(snapshot.idea.budgetInr),
        sublabel: snapshot.idea.isSample ? "Sample idea profile" : "Saved business budget",
        provenance: snapshot.idea.isSample ? "sample" : "saved",
      },
      {
        id: "estimated_setup",
        label: "Estimated Setup Cost",
        value: formatInr(startup.total),
        sublabel: snapshot.idea.isSample
          ? "Sample startup breakdown"
          : startup.provenance === "saved"
            ? "From saved Finance inputs"
            : "Editable sample estimate",
        provenance: startupProvenance,
      },
      {
        id: "opportunity_status",
        label: "Opportunity Status",
        value:
          snapshot.radar.hasRun && snapshot.radar.topScore != null
            ? `${snapshot.radar.topScore}/100`
            : snapshot.radar.hasRun
              ? "Checked"
              : "Not evaluated",
        sublabel: `Budget fit: ${budgetFitLabel(budgetFit)}`,
        provenance: snapshot.radar.hasRun ? "cached" : "unavailable",
      },
      {
        id: "validation_progress",
        label: "Idea Validation Progress",
        value: `${completedModules}/${totalModules} (${validationPct}%)`,
        sublabel: "Based on persisted module records",
        provenance: "saved",
      },
    ];
  } else if (stage === "planning") {
    kpis = [
      {
        id: "planned_investment",
        label: "Planned Investment",
        value: formatInr(startup.total),
        sublabel: `Budget: ${formatInr(snapshot.idea.budgetInr)}`,
        provenance: startupProvenance,
      },
      {
        id: "est_monthly_revenue",
        label: "Est. Monthly Revenue",
        value: formatInr(estRevenue),
        sublabel: "Projection estimate only",
        provenance: financeProvenance,
      },
      {
        id: "est_monthly_expenses",
        label: "Est. Monthly Expenses",
        value: formatInr(estExpenses),
        sublabel: "Fixed + ads + variable estimate",
        provenance: financeProvenance,
      },
      {
        id: "est_break_even",
        label: "Estimated Break-even",
        value: estBreakEven !== null ? `${estBreakEven} orders/mo` : "Not viable",
        sublabel:
          estBreakEven !== null
            ? "Deterministic finance.ts calculation"
            : "Contribution margin <= 0",
        provenance: financeProvenance,
      },
    ];
  } else {
    const rev = snapshot.ongoingActuals?.monthlyRevenue;
    const exp = snapshot.ongoingActuals?.monthlyExpenses;
    const hasRev = typeof rev === "number" && Number.isFinite(rev);
    const hasExp = typeof exp === "number" && Number.isFinite(exp);
    const customers = snapshot.ongoingActuals?.activeCustomers;
    const sales = snapshot.ongoingActuals?.monthlySales;
    const customerDisplay =
      typeof customers === "number" && Number.isFinite(customers)
        ? `${customers.toLocaleString("en-IN")} customers`
        : typeof sales === "number" && Number.isFinite(sales)
          ? `${sales.toLocaleString("en-IN")} sales`
          : "Not recorded";

    kpis = [
      {
        id: "actual_revenue",
        label: "Actual Monthly Revenue",
        value: hasRev ? formatInr(rev) : "Not recorded",
        sublabel: hasRev ? "User-entered operating figure" : "Enter real monthly figure",
        provenance: hasRev ? "saved" : "unavailable",
      },
      {
        id: "actual_expenses",
        label: "Actual Monthly Expenses",
        value: hasExp ? formatInr(exp) : "Not recorded",
        sublabel: hasExp ? "User-entered operating figure" : "Enter real monthly figure",
        provenance: hasExp ? "saved" : "unavailable",
      },
      {
        id: "actual_profit",
        label: "Actual Net Profit / Loss",
        value: health.netProfit !== null ? formatInr(health.netProfit) : "Insufficient data",
        sublabel:
          health.marginPct !== null ? `Net margin ${health.marginPct.toFixed(1)}%` : health.label,
        provenance: health.netProfit !== null ? "saved" : "unavailable",
      },
      {
        id: "active_customers",
        label: "Active Customers / Sales",
        value: customerDisplay,
        sublabel:
          customerDisplay === "Not recorded"
            ? "Add real count when available"
            : "User-entered operating figure",
        provenance: customerDisplay === "Not recorded" ? "unavailable" : "saved",
      },
    ];
  }

  // Charts (single-source deterministic; ZERO fabricated history)
  const bufferAmount = Math.max(0, snapshot.idea.budgetInr - startup.total);
  const budgetAllocation: BudgetAllocationPoint[] = [
    { name: "Setup cost", amount: startup.total },
    { name: "Buffer", amount: bufferAmount },
  ];

  const statusCounts: Record<ModuleStatus, number> = {
    completed: 0,
    in_progress: 0,
    needs_attention: 0,
    not_started: 0,
  };
  for (const mod of moduleStatuses) {
    statusCounts[mod.status] += 1;
  }
  const validationProgress: ValidationProgressPoint[] = [
    { name: "Done", count: statusCounts.completed, status: "completed" },
    { name: "Active", count: statusCounts.in_progress, status: "in_progress" },
    { name: "Review", count: statusCounts.needs_attention, status: "needs_attention" },
    { name: "Open", count: statusCounts.not_started, status: "not_started" },
  ];

  let revenueVsExpenses: RevenueVsExpensePoint[] = [];
  let costBreakdown: CostBreakdownPoint[] = [];
  let breakEvenSeries: BreakEvenPoint[] = [];

  if (stage === "ongoing" && health.netProfit !== null) {
    revenueVsExpenses = [
      {
        label: "Recorded period",
        revenue: Math.round(snapshot.ongoingActuals?.monthlyRevenue ?? 0),
        fixedExpenses: Math.round(snapshot.ongoingActuals?.monthlyExpenses ?? 0),
        variableExpenses: 0,
        netProfit: Math.round(health.netProfit),
      },
    ];
    costBreakdown = [
      {
        name: "Operating expenses",
        amount: Math.round(snapshot.ongoingActuals?.monthlyExpenses ?? 0),
      },
    ];
  } else if (effectiveFinanceInputs && effectiveFinanceOutputs) {
    const metrics = {
      categoryId: fallbackCatId,
      revenue: estRevenue,
      fixedExpenses: effectiveFinanceInputs.fixedCostsF + effectiveFinanceInputs.adSpendA,
      variableExpenses: estVariableCosts,
      grossProfit: estRevenue - estVariableCosts,
      netProfit: effectiveFinanceOutputs.monthlyProfit,
      contributionMargin: effectiveFinanceOutputs.contributionMargin,
      breakEvenOrders: effectiveFinanceOutputs.breakEvenOrders,
      monthlyCashRequirement:
        effectiveFinanceInputs.fixedCostsF + effectiveFinanceInputs.adSpendA + estVariableCosts,
      startupInvestment: effectiveFinanceOutputs.initialInvestmentI,
      paybackMonths: effectiveFinanceOutputs.paybackMonths,
      profitMarginPct:
        estRevenue > 0 ? (effectiveFinanceOutputs.monthlyProfit / estRevenue) * 100 : null,
      financeOutputs: effectiveFinanceOutputs,
      financeInputs: effectiveFinanceInputs,
    };
    revenueVsExpenses = buildRevenueVsExpensesData(metrics);
    costBreakdown = [
      { name: "Variable costs", amount: estVariableCosts },
      { name: "Fixed overhead", amount: Math.round(effectiveFinanceInputs.fixedCostsF) },
      { name: "Marketing / ads", amount: Math.round(effectiveFinanceInputs.adSpendA) },
    ];
    breakEvenSeries = buildBreakEvenSeries(metrics);
  }

  const scenarioComparison: ScenarioComparisonPoint[] = snapshot.simulation
    ? buildScenarioComparisonData(
        snapshot.simulation.p10,
        snapshot.simulation.p50,
        snapshot.simulation.p90,
      )
    : [];

  const historicalSeries = [...(snapshot.ongoingActuals?.history ?? [])];
  const hasHistoricalTrend = historicalSeries.length >= 2;

  const recentActivity: RecentActivityItem[] = [];
  if (snapshot.simulation?.createdAt) {
    recentActivity.push({
      id: `sim-${snapshot.simulation.id}`,
      label: "Simulation saved",
      detail: `Scenario "${snapshot.simulation.name}"`,
      timestamp: snapshot.simulation.createdAt,
    });
  }
  if (snapshot.financeUpdatedAt) {
    recentActivity.push({
      id: "finance-updated",
      label: "Finance inputs saved",
      detail: "Unit economics & startup breakdown updated",
      timestamp: snapshot.financeUpdatedAt,
    });
  }
  if (snapshot.radar.createdAt) {
    recentActivity.push({
      id: "radar-run",
      label: "Opportunity Radar run",
      detail: `${snapshot.radar.nicheCount} curated niche(s) evaluated`,
      timestamp: snapshot.radar.createdAt,
    });
  }
  if (snapshot.idea.updatedAt) {
    recentActivity.push({
      id: "idea-updated",
      label: "Business profile updated",
      detail: `${stage.toUpperCase()} stage workspace`,
      timestamp: snapshot.idea.updatedAt,
    });
  }
  recentActivity.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  return {
    header: {
      id: snapshot.idea.id,
      title: snapshot.idea.title,
      categoryName: category ? category.name : snapshot.idea.businessType,
      cityLabel,
      district,
      stage,
      stageLabel: stage.toUpperCase() as "IDEA" | "PLANNING" | "ONGOING",
      budgetInr: snapshot.idea.budgetInr,
      durationLabel: formatDurationLabel(snapshot.idea.durationMonths),
      updatedAt: snapshot.idea.updatedAt ?? snapshot.financeUpdatedAt ?? null,
      isSample: Boolean(snapshot.idea.isSample),
    },
    recentActivity,
    kpis,
    budgetFit,
    startupCosts: startup.items,
    totalStartupCostInr: startup.total,
    startupCostProvenance: startupProvenance,
    financeOutputs,
    financeProvenance,
    simulationOutOfDate,
    matchedSupplierCount,
    health,
    launchReadiness: {
      pct: validationPct,
      completedModules,
      totalModules,
      supplierReady: snapshot.suppliers.shortlistedCount > 0,
      legalReady:
        snapshot.legal.rulesTotal > 0 && snapshot.legal.rulesDone >= snapshot.legal.rulesTotal,
      pricingReady: Boolean(financeOutputs && financeOutputs.contributionMargin > 0),
      financeReady: Boolean(financeOutputs),
    },
    moduleStatuses,
    recommendedActions,
    levers,
    categoryHighlights,
    charts: {
      budgetAllocation,
      costBreakdown,
      validationProgress,
      revenueVsExpenses,
      breakEvenSeries,
      breakEvenOrders: estBreakEven,
      scenarioComparison,
      historicalSeries,
      hasHistoricalTrend,
    },
    opportunitySnapshot: {
      trendsStatus: snapshot.radar.trendsFetchedAt ? "cached" : "unavailable",
      trendsNote: snapshot.radar.trendsFetchedAt
        ? `Cached Trends fetched ${snapshot.radar.trendsFetchedAt.slice(0, 10)}`
        : "No cached Google Trends data loaded yet.",
      competitionStatus: "unavailable",
      competitionNote: "Live local competition count source is not enabled.",
      supplierStatus: matchedSupplierCount > 0 ? "cached" : "unavailable",
      supplierNote:
        matchedSupplierCount > 0
          ? `${matchedSupplierCount} public-source supplier(s) matched in ${city?.name ?? snapshot.idea.city}.`
          : `No matched public-source suppliers for ${city?.name ?? snapshot.idea.city} yet.`,
    },
    aiContext: {
      proposed_business: snapshot.idea.title,
      category_id: snapshot.idea.categoryId ?? undefined,
      city_id: snapshot.idea.cityId ?? undefined,
      budget_inr: snapshot.idea.budgetInr,
      stage,
      startup_cost_inr: startup.total,
      startup_cost_provenance: startup.provenance,
      completed_modules: completedModules,
      total_modules: totalModules,
      ...(stage === "ongoing"
        ? {
            current_monthly_revenue_inr: snapshot.ongoingActuals?.monthlyRevenue ?? null,
            current_monthly_costs_inr: snapshot.ongoingActuals?.monthlyExpenses ?? null,
            current_monthly_profit_inr: health.netProfit,
            current_margin_pct:
              health.marginPct !== null ? Number(health.marginPct.toFixed(1)) : null,
          }
        : {
            estimated_monthly_revenue_inr: estRevenue,
            estimated_monthly_expenses_inr: estExpenses,
            break_even_orders: estBreakEven,
          }),
    },
  };
}
