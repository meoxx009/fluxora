"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, RotateCcw, Save } from "lucide-react";

import { CategoryFinancePanel } from "@/components/app/category-finance-panel";
import { ContextualAiPanel } from "@/components/app/contextual-ai-panel";
import { FinanceProfitChart } from "@/components/charts/finance-profit-chart";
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
import {
  buildFinanceChartBars,
  calculateFinance,
  formatContributionMarginPct,
  formatInr,
  formatPayback,
  type FinanceInputField,
  type FinanceInputs,
} from "@/lib/finance";
import {
  EMPTY_FINANCE_DRAFT,
  financeInputsToDraft,
  formatOrderCount,
  getDemoFinanceInputs,
  isDraftEmpty,
  parseFinanceDraft,
  type FinanceDraft,
} from "@/lib/finance-form";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

interface FieldSpec {
  field: FinanceInputField;
  label: string;
  unit: string;
  helperText: string;
  placeholder: string;
  step?: string;
}

const INPUT_GROUPS: ReadonlyArray<{
  id: string;
  title: string;
  description: string;
  fields: readonly FieldSpec[];
}> = [
  {
    id: "unit-economics",
    title: "Pricing & unit economics",
    description: "One-order economics before monthly fixed and ad spend.",
    fields: [
      {
        field: "sellingPriceP",
        label: "Selling price per unit",
        unit: "₹",
        helperText: "Planned selling price before discounts.",
        placeholder: "e.g. 999",
        step: "1",
      },
      {
        field: "unitCostC",
        label: "Landed unit cost",
        unit: "₹",
        helperText: "COGS, packaging, and shipping per unit.",
        placeholder: "e.g. 380",
        step: "1",
      },
      {
        field: "feePct",
        label: "Payment fee rate",
        unit: "%",
        helperText: "One blended rate including COD cost (stored as decimal).",
        placeholder: "e.g. 2.5",
        step: "0.1",
      },
      {
        field: "returnRate",
        label: "Return rate (RTO)",
        unit: "%",
        helperText: "Share of placed orders returned (0–100%). Also sets Simulator mode.",
        placeholder: "e.g. 8",
        step: "0.5",
      },
      {
        field: "returnLossL",
        label: "Return loss per returned order",
        unit: "₹",
        helperText: "Outbound + return shipping, unrefunded fee, and unsellable stock.",
        placeholder: "e.g. 140",
        step: "1",
      },
    ],
  },
  {
    id: "traffic-operating",
    title: "Traffic & monthly operating costs",
    description: "Monthly orders are derived from ad spend, CPC, organic visits, and conversion.",
    fields: [
      {
        field: "fixedCostsF",
        label: "Fixed monthly costs",
        unit: "₹ / month",
        helperText: "Tools, storage, software, and overhead.",
        placeholder: "e.g. 18000",
        step: "100",
      },
      {
        field: "adSpendA",
        label: "Monthly ad spend",
        unit: "₹ / month",
        helperText: "Set to 0 if not running paid ads (CPC is then ignored).",
        placeholder: "e.g. 30000",
        step: "500",
      },
      {
        field: "cpc",
        label: "Cost per click (CPC)",
        unit: "₹ / click",
        helperText: "Used when ad spend is above 0. Also sets Simulator mode.",
        placeholder: "e.g. 12",
        step: "0.5",
      },
      {
        field: "organicVisits",
        label: "Organic monthly visits",
        unit: "visits / month",
        helperText: "Expected non-paid traffic each month.",
        placeholder: "e.g. 900",
        step: "50",
      },
      {
        field: "conversionRate",
        label: "Conversion rate",
        unit: "%",
        helperText: "Share of visits placing an order. Also sets Simulator mode.",
        placeholder: "e.g. 2.2",
        step: "0.1",
      },
    ],
  },
  {
    id: "startup-items",
    title: "One-time startup line items",
    description: "Initial investment equals the sum of these five one-time costs only.",
    fields: [
      {
        field: "startupOpeningInventoryInr",
        label: "Opening inventory",
        unit: "₹",
        helperText: "Initial production batch stock.",
        placeholder: "e.g. 75000",
        step: "500",
      },
      {
        field: "startupPackagingInr",
        label: "Packaging",
        unit: "₹",
        helperText: "Bottles, boxes, labels, and inserts.",
        placeholder: "e.g. 25000",
        step: "500",
      },
      {
        field: "startupWebsiteBrandingInr",
        label: "Website & branding",
        unit: "₹",
        helperText: "Store setup, domain, and visual identity.",
        placeholder: "e.g. 25000",
        step: "500",
      },
      {
        field: "startupRegistrationLegalInr",
        label: "Registration & legal",
        unit: "₹",
        helperText: "Basic registrations and filings.",
        placeholder: "e.g. 15000",
        step: "500",
      },
      {
        field: "startupOtherInr",
        label: "Other one-time costs",
        unit: "₹",
        helperText: "Samples, shoots, and miscellaneous setup.",
        placeholder: "e.g. 10000",
        step: "500",
      },
    ],
  },
];

import {
  type BusinessCategoryId,
  type BusinessStageId,
  type MpCityId,
} from "@/lib/business-foundation";

export interface FinancePlannerProps {
  mode: "demo" | "app";
  ideaId?: string;
  userId?: string;
  initialCategoryId?: BusinessCategoryId | null;
  initialCityId?: MpCityId | null;
  businessStage?: BusinessStageId | null;
  initialInputs: FinanceInputs | null;
  initialUpdatedAt?: string | null;
  loadError?: string | null;
}

type SaveState = "idle" | "saving" | "saved" | "error";

export function FinancePlanner({
  mode,
  ideaId,
  userId,
  initialCategoryId = null,
  initialCityId = null,
  businessStage = null,
  initialInputs,
  initialUpdatedAt = null,
  loadError = null,
}: FinancePlannerProps) {
  const [draft, setDraft] = React.useState<FinanceDraft>(() =>
    initialInputs
      ? financeInputsToDraft(initialInputs)
      : mode === "demo"
        ? financeInputsToDraft(getDemoFinanceInputs())
        : { ...EMPTY_FINANCE_DRAFT },
  );
  const [touched, setTouched] = React.useState<boolean>(
    () => Boolean(initialInputs) || mode === "demo",
  );
  const [saveState, setSaveState] = React.useState<SaveState>("idle");
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [savedAt, setSavedAt] = React.useState<string | null>(initialUpdatedAt);

  const draftIsEmpty = isDraftEmpty(draft);
  const parsed = React.useMemo(() => parseFinanceDraft(draft), [draft]);
  const financeResult = React.useMemo(
    () => (parsed.ok ? calculateFinance(parsed.inputs) : null),
    [parsed],
  );

  const errorsByField = React.useMemo(() => {
    const map = new Map<FinanceInputField, string>();
    if (!touched) return map;
    if (!parsed.ok) {
      for (const err of parsed.errors) {
        if (!map.has(err.field)) {
          map.set(err.field, err.message);
        }
      }
    } else if (financeResult && !financeResult.ok) {
      for (const err of financeResult.errors) {
        if (!map.has(err.field)) {
          map.set(err.field, err.message);
        }
      }
    }
    return map;
  }, [parsed, financeResult, touched]);

  const outputs = financeResult && financeResult.ok ? financeResult.value : null;
  const chartBars = React.useMemo(
    () => (parsed.ok && outputs ? buildFinanceChartBars(parsed.inputs, outputs) : null),
    [parsed, outputs],
  );

  function handleChange(field: FinanceInputField, value: string) {
    setTouched(true);
    setSaveState("idle");
    setSaveError(null);
    setDraft((prev) => ({ ...prev, [field]: value }));
  }

  function handleLoadSample() {
    setDraft(financeInputsToDraft(getDemoFinanceInputs()));
    setTouched(true);
    setSaveState("idle");
    setSaveError(null);
  }

  async function handleSave() {
    if (mode !== "app" || !ideaId || !userId) return;
    setTouched(true);
    setSaveError(null);

    if (!parsed.ok || !financeResult || !financeResult.ok) {
      return;
    }

    setSaveState("saving");
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("finance_inputs")
        .upsert(
          {
            idea_id: ideaId,
            user_id: userId,
            inputs: parsed.inputs,
            outputs: financeResult.value,
          },
          { onConflict: "idea_id" },
        )
        .select("updated_at")
        .single();

      if (error) {
        setSaveState("error");
        setSaveError("Could not save your finance inputs. Please check your connection and retry.");
        return;
      }

      setSavedAt(typeof data?.updated_at === "string" ? data.updated_at : new Date().toISOString());
      setSaveState("saved");
    } catch {
      setSaveState("error");
      setSaveError("Could not save your finance inputs. Please check your connection and retry.");
    }
  }

  const savedLabel = savedAt
    ? new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(savedAt))
    : null;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="neutral">MVP module</Badge>
            <ProvenanceBadge provenance="assumption" />
          </div>
          <h1 className="type-h1 text-ink">Finance Planner</h1>
          <p className="type-body max-w-2xl text-ink-muted">
            Check unit economics, monthly profit or loss, break-even orders, and payback from your
            assumptions. Estimates are ranges, never guarantees.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="md" onClick={handleLoadSample}>
            <RotateCcw className="size-4" strokeWidth={1.5} aria-hidden="true" />
            {mode === "demo" ? "Reset to sample" : "Load sample inputs"}
          </Button>
          {mode === "app" && (
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={handleSave}
              loading={saveState === "saving"}
              loadingLabel="Saving…"
              disabled={!parsed.ok || saveState === "saving"}
            >
              <Save className="size-4" strokeWidth={1.5} aria-hidden="true" />
              Save inputs
            </Button>
          )}
        </div>
      </div>

      {/* Mode / load / save status banners */}
      {loadError && (
        <Banner variant="danger" title="Could not load saved inputs">
          {loadError}
        </Banner>
      )}

      {mode === "demo" && (
        <Banner variant="info" title="Demo mode — edits are not saved">
          All numbers below start from the Jaipur perfume sample assumptions. Changing inputs
          updates estimates live in your browser with no database writes.
        </Banner>
      )}

      {mode === "app" && saveState === "error" && saveError && (
        <Banner
          variant="danger"
          title="Save failed"
          action={
            <Button type="button" variant="outline" size="sm" onClick={handleSave}>
              Retry save
            </Button>
          }
        >
          {saveError}
        </Banner>
      )}

      {mode === "app" && saveState === "saved" && (
        <Banner variant="info" title="Inputs saved">
          Your Finance Planner inputs and snapshot are saved to this idea
          {savedLabel ? ` (${savedLabel})` : ""}.
        </Banner>
      )}

      {mode === "app" && draftIsEmpty && !loadError && (
        <Card variant="warm">
          <CardContent className="flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-1">
              <h2 className="font-display text-lg font-semibold text-ink">No saved inputs yet</h2>
              <p className="type-small text-ink-muted">
                Enter your own unit economics below, or start with the Jaipur perfume assumptions
                and edit from there.
              </p>
            </div>
            <Button type="button" variant="primary" size="md" onClick={handleLoadSample}>
              Use sample inputs
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Main 2-column workspace */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left: Input groups */}
        <div className="flex flex-col gap-5 lg:col-span-7">
          {INPUT_GROUPS.map((group) => (
            <Card key={group.id}>
              <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex flex-col gap-1">
                  <CardTitle className="font-display text-lg">{group.title}</CardTitle>
                  <CardDescription>{group.description}</CardDescription>
                </div>
                <ProvenanceBadge provenance="assumption" className="self-start sm:self-auto" />
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {group.fields.map((spec) => (
                  <Input
                    key={spec.field}
                    id={`finance-${spec.field}`}
                    name={spec.field}
                    type="number"
                    inputMode="decimal"
                    step={spec.step ?? "any"}
                    label={`${spec.label} (${spec.unit})`}
                    helperText={spec.helperText}
                    placeholder={spec.placeholder}
                    value={draft[spec.field]}
                    onChange={(e) => handleChange(spec.field, e.target.value)}
                    error={errorsByField.get(spec.field)}
                  />
                ))}
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Right: Sticky results & single breakdown chart */}
        <aside className="flex flex-col gap-5 lg:sticky lg:top-24 lg:col-span-5">
          {!outputs ? (
            <Card>
              <CardHeader>
                <CardTitle className="font-display text-lg">Estimated results</CardTitle>
                <CardDescription>
                  {draftIsEmpty
                    ? "Enter all required assumptions on the left to calculate your unit economics and monthly profit."
                    : "Fix the highlighted input errors to update your estimates."}
                </CardDescription>
              </CardHeader>
              {!draftIsEmpty && errorsByField.size > 0 && (
                <CardContent>
                  <div className="flex items-start gap-2 rounded-lg border border-danger bg-danger/10 p-3 text-sm text-ink">
                    <AlertCircle
                      className="mt-0.5 size-4 shrink-0 text-danger"
                      aria-hidden="true"
                    />
                    <span>
                      {errorsByField.size}{" "}
                      {errorsByField.size === 1 ? "field needs" : "fields need"} a valid value
                      before results can be calculated.
                    </span>
                  </div>
                </CardContent>
              )}
            </Card>
          ) : (
            <>
              {/* Viability & 100% return warnings — never hidden */}
              {outputs.viabilityMessage && (
                <Banner variant="danger" title="Viability warning">
                  {outputs.viabilityMessage}
                </Banner>
              )}

              {outputs.warnings.map((warning) => (
                <Banner key={warning} variant="warning" title="Input warning">
                  {warning}
                </Banner>
              ))}

              <Card className="shadow-md">
                <CardHeader className="gap-2 border-b border-card-border pb-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="font-display text-lg">Estimated results</CardTitle>
                    <ProvenanceBadge provenance="assumption" className="self-start sm:self-auto" />
                  </div>
                  <CardDescription>
                    {mode === "app" && savedLabel
                      ? `Last saved ${savedLabel}. Estimates update live as you type.`
                      : "Calculated locally in your browser. Display values are rounded."}
                  </CardDescription>
                </CardHeader>

                <CardContent className="flex flex-col gap-5 pt-5">
                  {/* Headline monthly profit / loss card */}
                  <div
                    className={cn(
                      "flex flex-col gap-1 rounded-lg border p-4",
                      outputs.monthlyProfit < 0
                        ? "border-danger bg-danger/10"
                        : "border-powder bg-powder/30",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="type-label text-ink">
                        {outputs.monthlyProfit < 0 ? "Monthly loss" : "Monthly profit"}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink">
                        {outputs.monthlyProfit < 0 ? (
                          <AlertCircle className="size-3.5 text-danger" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="size-3.5 text-success" aria-hidden="true" />
                        )}
                        {outputs.monthlyProfit < 0 ? "Negative" : "Positive"}
                      </span>
                    </div>
                    <p
                      data-testid="finance-monthly-profit"
                      className="type-numeric text-3xl text-ink"
                    >
                      {formatInr(outputs.monthlyProfit)}
                    </p>
                    <p className="text-xs text-ink-muted">
                      After unit costs, returns, fixed monthly costs, and ad spend.
                    </p>
                  </div>

                  {/* Core KPI grid */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-lg border border-card-border bg-linen/70 p-3">
                      <p className="type-label text-ink-muted">Contribution margin</p>
                      <p data-testid="finance-cm" className="type-numeric mt-1 text-xl text-ink">
                        {formatInr(outputs.contributionMargin)}
                      </p>
                      <p className="text-xs text-ink-muted">Per kept unit</p>
                    </div>

                    <div className="rounded-lg border border-card-border bg-linen/70 p-3">
                      <p className="type-label text-ink-muted">Contribution margin %</p>
                      <p
                        data-testid="finance-cm-pct"
                        className="type-numeric mt-1 text-xl text-ink"
                      >
                        {formatContributionMarginPct(outputs.contributionMarginPct)}
                      </p>
                      <p className="text-xs text-ink-muted">CM ÷ selling price</p>
                    </div>

                    <div className="rounded-lg border border-card-border bg-linen/70 p-3">
                      <p className="type-label text-ink-muted">Monthly orders</p>
                      <p
                        data-testid="finance-orders"
                        className="type-numeric mt-1 text-xl text-ink"
                      >
                        {formatOrderCount(outputs.orders0)}
                      </p>
                      <p className="text-xs text-ink-muted">
                        From {formatOrderCount(outputs.traffic)} visits
                      </p>
                    </div>

                    <div className="rounded-lg border border-card-border bg-linen/70 p-3">
                      <p className="type-label text-ink-muted">Break-even orders</p>
                      <p
                        data-testid="finance-breakeven"
                        className="type-numeric mt-1 text-xl text-ink"
                      >
                        {outputs.breakEvenOrders === null
                          ? "Hidden"
                          : formatOrderCount(outputs.breakEvenOrders)}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {outputs.breakEvenOrders === null
                          ? "Not viable at current inputs"
                          : "Orders before returns"}
                      </p>
                    </div>

                    <div className="rounded-lg border border-card-border bg-linen/70 p-3">
                      <p className="type-label text-ink-muted">Payback period</p>
                      <p
                        data-testid="finance-payback"
                        className={cn(
                          "mt-1 font-medium text-ink",
                          outputs.paybackDisplayState === "reached"
                            ? "type-numeric text-base whitespace-nowrap sm:text-xl"
                            : "type-small",
                        )}
                      >
                        {formatPayback(outputs)}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {outputs.breakEvenMonth !== null
                          ? `Break-even month: ${outputs.breakEvenMonth}`
                          : "One-time investment recovery"}
                      </p>
                    </div>

                    <div className="rounded-lg border border-card-border bg-linen/70 p-3">
                      <p className="type-label text-ink-muted">Startup investment</p>
                      <p
                        data-testid="finance-investment"
                        className="type-numeric mt-1 text-xl text-ink"
                      >
                        {formatInr(outputs.startupBudgetBreakdown.total)}
                      </p>
                      <p className="text-xs text-ink-muted">Sum of 5 one-time items</p>
                    </div>
                  </div>

                  {/* Single chart */}
                  {chartBars && <FinanceProfitChart bars={chartBars} />}

                  <p className="border-t border-card-border pt-3 text-xs leading-relaxed text-ink-muted">
                    Estimates are calculated from editable assumptions, not guaranteed profit.
                    Currency is rounded to the nearest rupee; margin % to 1 decimal.
                  </p>
                </CardContent>
              </Card>
            </>
          )}
        </aside>
      </div>

      <CategoryFinancePanel
        initialCategory={initialCategoryId ?? "food_restaurants"}
        businessStage={businessStage}
        onApplyToPlanner={(mappedInputs) => {
          setDraft(financeInputsToDraft(mappedInputs));
          setTouched(true);
          setSaveError(null);
          setSaveState("idle");
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />

      <ContextualAiPanel
        mode={mode}
        target="module_finance"
        title="Finance Planner AI Explanation"
        description="Explains unit costs, contribution margin, break-even, and profit or loss from your numbers."
        ideaId={ideaId}
        categoryId={initialCategoryId}
        cityId={initialCityId}
        businessStage={businessStage}
        contextData={{
          contributionMargin: outputs?.contributionMargin ?? null,
          contributionMarginPct: outputs?.contributionMarginPct ?? null,
          orders0: outputs?.orders0 ?? null,
          monthlyProfit: outputs?.monthlyProfit ?? null,
          breakEvenOrders: outputs?.breakEvenOrders ?? null,
          paybackMonths: outputs?.paybackMonths ?? null,
          initialInvestmentI: outputs?.startupBudgetBreakdown.total ?? null,
        }}
        demoSummaryLines={
          outputs
            ? [
                `Contribution margin: ${formatInr(outputs.contributionMargin)} per order.`,
                `Estimated monthly profit/loss: ${formatInr(outputs.monthlyProfit)}.`,
                `Break-even volume: ${outputs.breakEvenOrders ?? "not viable"} orders/month.`,
              ]
            : ["Enter finance inputs above to inspect unit economics."]
        }
      />
    </div>
  );
}

export function FinancePlannerSkeleton() {
  return (
    <div className="flex flex-col gap-6" role="status" aria-label="Loading Finance Planner">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-6 w-40 rounded-full" />
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-5 w-full max-w-xl" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-5 lg:col-span-7">
          <Skeleton className="h-64 w-full rounded-lg" />
          <Skeleton className="h-64 w-full rounded-lg" />
        </div>
        <div className="lg:col-span-5">
          <Skeleton className="h-[520px] w-full rounded-lg" />
        </div>
      </div>
      <span className="sr-only">Loading finance inputs and estimates…</span>
    </div>
  );
}
