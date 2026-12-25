"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { RotateCcw, TrendingDown, TrendingUp } from "lucide-react";

import {
  Badge,
  Banner,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  ProvenanceBadge,
  Skeleton,
} from "@/components/ui";

const chartFallback = () => <Skeleton className="h-56 w-full rounded-lg" />;
const RevenueVsExpensesChart = dynamic(
  () => import("@/components/charts/multi-business-charts").then((m) => m.RevenueVsExpensesChart),
  { ssr: false, loading: chartFallback },
);
const CostBreakdownChart = dynamic(
  () => import("@/components/charts/multi-business-charts").then((m) => m.CostBreakdownChart),
  { ssr: false, loading: chartFallback },
);
const BreakEvenChart = dynamic(
  () => import("@/components/charts/multi-business-charts").then((m) => m.BreakEvenChart),
  { ssr: false, loading: chartFallback },
);
const RunRateProjectionChart = dynamic(
  () => import("@/components/charts/multi-business-charts").then((m) => m.RunRateProjectionChart),
  { ssr: false, loading: chartFallback },
);
import {
  BUSINESS_CATEGORIES,
  type BusinessCategoryId,
  type BusinessStageId,
} from "@/lib/business-foundation";
import {
  buildBreakEvenSeries,
  buildCostBreakdownData,
  buildRevenueVsExpensesData,
  buildRunRateSeries,
  calculateCategoryMetrics,
  computeFinancialLevers,
  getCategoryFinanceProfile,
  getDefaultCategoryValues,
} from "@/lib/category-finance";
import {
  formatContributionMarginPct,
  formatInr,
  formatPayback,
  type FinanceInputs,
} from "@/lib/finance";

export function CategoryFinancePanel({
  initialCategory = "food_restaurants",
  businessStage = null,
  onApplyToPlanner,
}: {
  initialCategory?: BusinessCategoryId;
  businessStage?: BusinessStageId | null;
  onApplyToPlanner?: (inputs: FinanceInputs, categoryId: BusinessCategoryId) => void;
}) {
  const [categoryId, setCategoryId] = React.useState<BusinessCategoryId>(initialCategory);
  const [values, setValues] = React.useState<Record<string, number>>(() =>
    getDefaultCategoryValues(initialCategory),
  );

  const profile = React.useMemo(() => getCategoryFinanceProfile(categoryId), [categoryId]);
  const calc = React.useMemo(
    () => calculateCategoryMetrics(categoryId, values),
    [categoryId, values],
  );
  const levers = React.useMemo(
    () => (calc.ok ? computeFinancialLevers(calc.value.financeInputs) : []),
    [calc],
  );

  const handleCategoryChange = (nextId: BusinessCategoryId) => {
    setCategoryId(nextId);
    setValues(getDefaultCategoryValues(nextId));
  };

  const handleFieldChange = (key: string, raw: string) => {
    const parsed = raw.trim() === "" ? 0 : Number(raw);
    setValues((prev) => ({
      ...prev,
      [key]: Number.isFinite(parsed) ? parsed : 0,
    }));
  };

  return (
    <Card className="border-card-border bg-surface" data-testid="category-finance-panel">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="font-display text-xl text-ink">
              Category Finance Explorer (15 Business Types)
            </CardTitle>
            <ProvenanceBadge provenance="assumption" />
            <Badge variant="neutral" className="tracking-normal normal-case">
              {businessStage === "ongoing"
                ? "Estimate — compare against actuals"
                : "Estimated from editable assumptions"}
            </Badge>
          </div>
          <CardDescription>{profile.summary}</CardDescription>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-end">
          <div className="flex flex-col gap-1">
            <label htmlFor="category-finance-select" className="type-small font-medium text-ink">
              Business category
            </label>
            <select
              id="category-finance-select"
              value={categoryId}
              onChange={(e) => handleCategoryChange(e.target.value as BusinessCategoryId)}
              className="min-h-11 rounded-md border border-ice bg-surface px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              {BUSINESS_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <Button
            type="button"
            variant="secondary"
            onClick={() => setValues(getDefaultCategoryValues(categoryId))}
            className="min-h-11 shrink-0"
          >
            <RotateCcw className="size-4" strokeWidth={1.5} aria-hidden="true" />
            Reset sample
          </Button>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-6 border-t border-ice pt-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {profile.fields.map((field) => (
            <div key={field.key} className="flex flex-col gap-1">
              <label htmlFor={`cat-fin-${field.key}`} className="type-small font-medium text-ink">
                {field.label}{" "}
                <span className="text-xs font-normal text-ink-muted">({field.unit})</span>
              </label>
              <Input
                id={`cat-fin-${field.key}`}
                type="number"
                inputMode="decimal"
                step={field.step ?? (field.kind === "percent" ? "0.5" : "1")}
                min={field.min ?? 0}
                max={field.max}
                value={Number.isFinite(values[field.key]) ? values[field.key] : ""}
                placeholder={field.placeholder}
                onChange={(e) => handleFieldChange(field.key, e.target.value)}
                className="min-h-11"
              />
              <p className="text-[11px] text-ink-muted">{field.helperText}</p>
            </div>
          ))}
        </div>

        {!calc.ok ? (
          <Banner variant="warning" title="Fix input value to calculate metrics">
            <p className="type-small text-ink-muted">{calc.error}</p>
          </Banner>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
              <MetricTile
                label="Monthly revenue (est.)"
                value={formatInr(calc.value.revenue)}
                sub="Net of returns / wastage"
              />
              <MetricTile
                label="Total expenses (est.)"
                value={formatInr(calc.value.monthlyCashRequirement)}
                sub="Fixed + ads + variable costs"
              />
              <MetricTile
                label="Contribution margin"
                value={formatInr(calc.value.contributionMargin)}
                sub={`${formatContributionMarginPct(calc.value.financeOutputs.contributionMarginPct)} per unit / order`}
              />
              <MetricTile
                label="Gross profit (est.)"
                value={formatInr(calc.value.grossProfit)}
                sub="Revenue minus variable costs"
              />
              <MetricTile
                label="Net profit / loss (est.)"
                value={formatInr(calc.value.netProfit)}
                sub={
                  calc.value.profitMarginPct !== null
                    ? `${(calc.value.profitMarginPct * 100).toFixed(1)}% net margin`
                    : "No revenue"
                }
              />
              <MetricTile
                label="Break-even / payback"
                value={
                  calc.value.breakEvenOrders !== null
                    ? `${calc.value.breakEvenOrders} ${profile.volumeUnit}`
                    : "Not viable"
                }
                sub={`Payback: ${formatPayback(calc.value.financeOutputs)}`}
              />
            </div>

            {onApplyToPlanner && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ice bg-linen/50 px-4 py-3 text-xs">
                <p className="text-ink-muted">
                  Apply these deterministic <strong>{profile.title}</strong> assumptions into the
                  main Finance Planner so Decision Simulator stays mathematically matched.
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  data-testid="apply-category-to-planner"
                  onClick={() => onApplyToPlanner(calc.value.financeInputs, categoryId)}
                >
                  Apply to Finance Planner
                </Button>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-lg border border-ice bg-surface p-3">
                <h3 className="type-label mb-2 text-ink">Revenue vs Expenses</h3>
                <RevenueVsExpensesChart data={buildRevenueVsExpensesData(calc.value)} />
              </div>
              <div className="rounded-lg border border-ice bg-surface p-3">
                <h3 className="type-label mb-2 text-ink">Cost Breakdown</h3>
                <CostBreakdownChart data={buildCostBreakdownData(calc.value)} />
              </div>
              <div className="rounded-lg border border-ice bg-surface p-3">
                <h3 className="type-label mb-2 text-ink">Break-even Curve</h3>
                <BreakEvenChart
                  data={buildBreakEvenSeries(calc.value)}
                  breakEvenOrders={calc.value.breakEvenOrders}
                />
              </div>
              <div className="rounded-lg border border-ice bg-surface p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="type-label text-ink">6-Month Run-Rate Projection</h3>
                  <Badge variant="neutral" className="tracking-normal normal-case">
                    Assumption
                  </Badge>
                </div>
                <RunRateProjectionChart data={buildRunRateSeries(calc.value)} />
              </div>
            </div>

            {levers.length > 0 && (
              <div className="rounded-lg border border-ice bg-linen/60 p-4">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  {calc.value.netProfit < 0 ? (
                    <TrendingDown className="size-4 text-danger" aria-hidden="true" />
                  ) : (
                    <TrendingUp className="size-4 text-ink" aria-hidden="true" />
                  )}
                  <h3 className="type-small font-semibold text-ink">
                    {calc.value.netProfit < 0
                      ? "Deterministic loss-recovery levers (calculated by finance.ts)"
                      : "Deterministic growth & margin levers (calculated by finance.ts)"}
                  </h3>
                </div>
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  {levers.map((lever) => (
                    <div
                      key={lever.id}
                      className="flex flex-col gap-1 rounded-md border border-ice bg-surface p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-ink">{lever.title}</span>
                        <span className="type-numeric font-semibold text-ink">
                          {lever.deltaProfitInr >= 0 ? "+" : ""}
                          {formatInr(lever.deltaProfitInr)}/mo
                        </span>
                      </div>
                      <p className="text-ink-muted">{lever.action}</p>
                      <p className="type-numeric text-ink-muted">
                        Projected monthly profit: {formatInr(lever.projectedMonthlyProfit)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function MetricTile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg border border-card-border bg-linen/60 p-3">
      <p className="type-label text-ink-muted">{label}</p>
      <p className="type-numeric mt-1 text-lg font-semibold text-ink">{value}</p>
      {sub && <p className="text-[11px] text-ink-muted">{sub}</p>}
    </div>
  );
}
