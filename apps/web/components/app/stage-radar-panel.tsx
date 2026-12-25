"use client";

import * as React from "react";
import { Compass, Layers, Sparkles } from "lucide-react";

import { ContextualAiPanel } from "@/components/app/contextual-ai-panel";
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
} from "@/components/ui";
import {
  BUSINESS_CATEGORIES,
  SUPPORTED_CITIES,
  getCategoryById,
  getCityById,
  type BusinessCategoryId,
  type BusinessStageId,
  type MpCityId,
} from "@/lib/business-foundation";
import { formatInr } from "@/lib/finance";
import {
  buildOngoingPerformanceSummary,
  buildSignalIntegrityList,
  buildStageCategorySnapshot,
  countMatchingSuppliers,
  discoverBusinessIdeas,
  type CommitmentMode,
  type DiscoveredConcept,
  type RiskTolerance,
  type SupplierIndexEntry,
} from "@/lib/stage-radar";
import { cn } from "@/lib/utils";

export interface StageRadarPanelProps {
  mode: "demo" | "app";
  ideaId?: string;
  ideaTitle: string;
  initialCategoryId?: BusinessCategoryId | null;
  initialCityId?: MpCityId | null;
  initialStage?: BusinessStageId | null;
  budgetInr: number;
  supplierIndex?: readonly SupplierIndexEntry[];
}

const BUDGET_STATUS_LABELS: Record<DiscoveredConcept["budgetStatus"], string> = {
  fits_budget: "Fits budget",
  stretch: "Stretch fit",
  above_budget: "Above budget",
};

function MiniComparisonBars({
  label,
  items,
}: {
  label: string;
  items: ReadonlyArray<{ name: string; value: number; tone: "ink" | "powder" | "cotton" }>;
}) {
  const maxAbs = Math.max(1, ...items.map((item) => Math.abs(item.value)));
  return (
    <div
      className="flex flex-col gap-2 rounded-lg border border-ice bg-linen/50 p-3"
      role="img"
      aria-label={label}
    >
      <p className="type-label text-ink-muted">{label}</p>
      <div className="flex flex-col gap-2">
        {items.map((item) => {
          const pct = Math.min(100, Math.max(4, Math.round((Math.abs(item.value) / maxAbs) * 100)));
          return (
            <div key={item.name} className="flex flex-col gap-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-muted">{item.name}</span>
                <span className="type-numeric font-semibold text-ink">{formatInr(item.value)}</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-ice/70">
                <div
                  className={cn(
                    "h-full rounded-full",
                    item.tone === "ink"
                      ? "bg-ink"
                      : item.tone === "powder"
                        ? "bg-powder"
                        : "border border-ice bg-cotton",
                  )}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function StageRadarPanel({
  mode,
  ideaId,
  ideaTitle,
  initialCategoryId = null,
  initialCityId = null,
  initialStage = "idea",
  budgetInr,
  supplierIndex = [],
}: StageRadarPanelProps) {
  const [activeTab, setActiveTab] = React.useState<"stage" | "discover">("stage");
  const [stage, setStage] = React.useState<BusinessStageId>(initialStage ?? "idea");
  const [categoryId, setCategoryId] = React.useState<BusinessCategoryId>(
    initialCategoryId ?? "snacks_cafes",
  );
  const [cityId, setCityId] = React.useState<MpCityId>(initialCityId ?? "bhopal");
  const [workingBudget, setWorkingBudget] = React.useState(String(budgetInr || 200000));

  // IDEA stage inputs
  const [offering, setOffering] = React.useState("");
  const [targetCustomers, setTargetCustomers] = React.useState("");
  const [experience, setExperience] = React.useState("");
  const [mainObjective, setMainObjective] = React.useState("");

  // PLANNING stage inputs
  const [launchDate, setLaunchDate] = React.useState("");
  const [launchMonths, setLaunchMonths] = React.useState("3");
  const [expectedMonthlyCost, setExpectedMonthlyCost] = React.useState("");
  const [supplierNeeds, setSupplierNeeds] = React.useState("");

  // ONGOING stage inputs
  const [ongoingRev, setOngoingRev] = React.useState("");
  const [ongoingExp, setOngoingExp] = React.useState("");
  const [ongoingOrders, setOngoingOrders] = React.useState("");
  const [ongoingCustomers, setOngoingCustomers] = React.useState("");
  const [inventoryNote, setInventoryNote] = React.useState("");

  // Explore-from-scratch (`explore_from_scratch`) preferences
  const [discCity, setDiscCity] = React.useState<MpCityId>(initialCityId ?? "bhopal");
  const [discBudget, setDiscBudget] = React.useState(String(budgetInr || 200000));
  const [discInterests, setDiscInterests] = React.useState<BusinessCategoryId[]>([
    initialCategoryId ?? "snacks_cafes",
  ]);
  const [discExperience, setDiscExperience] = React.useState("");
  const [discCommitment, setDiscCommitment] = React.useState<CommitmentMode>("full_time");
  const [discRisk, setDiscRisk] = React.useState<RiskTolerance>("medium");

  const numericBudget = Math.max(0, Number(workingBudget) || 0);
  const category = getCategoryById(categoryId);
  const city = getCityById(cityId);

  const toggleInterest = (id: BusinessCategoryId) => {
    setDiscInterests((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const matchedSupplierCount = React.useMemo(
    () => countMatchingSuppliers(supplierIndex, categoryId, cityId),
    [supplierIndex, categoryId, cityId],
  );

  const stageSnapshot = React.useMemo(
    () =>
      buildStageCategorySnapshot({
        categoryId,
        cityId,
        budgetInr: numericBudget,
        expectedMonthlyCostOverrideInr: expectedMonthlyCost.trim()
          ? Number(expectedMonthlyCost)
          : null,
      }),
    [categoryId, cityId, numericBudget, expectedMonthlyCost],
  );

  const discovered = React.useMemo(
    () =>
      discoverBusinessIdeas({
        cityId: discCity,
        budgetInr: Number(discBudget) || 0,
        interestCategoryIds: discInterests,
        experience: discExperience,
        commitment: discCommitment,
        riskTolerance: discRisk,
      }),
    [discCity, discBudget, discInterests, discExperience, discCommitment, discRisk],
  );

  const ongoingSummary = React.useMemo(
    () =>
      buildOngoingPerformanceSummary({
        categoryId,
        revenue: ongoingRev.trim() ? Number(ongoingRev) : null,
        expenses: ongoingExp.trim() ? Number(ongoingExp) : null,
      }),
    [categoryId, ongoingRev, ongoingExp],
  );

  const signalIntegrity = React.useMemo(
    () =>
      buildSignalIntegrityList({
        stage,
        categoryId,
        cityId,
        supplierCount: matchedSupplierCount,
      }),
    [stage, categoryId, cityId, matchedSupplierCount],
  );

  const aiTarget =
    stage === "idea" ? "stage_idea" : stage === "planning" ? "stage_planning" : "stage_ongoing";

  const stageContextData: Record<string, unknown> =
    stage === "idea"
      ? {
          proposed_business: ideaTitle,
          offering: offering || undefined,
          target_customers: targetCustomers || stageSnapshot.targetCustomers,
          city_id: cityId,
          budget_inr: numericBudget,
          sample_startup_inr: stageSnapshot.startupInvestmentInr,
          sample_price_inr: stageSnapshot.suggestedSellingPriceInr,
          experience: experience || undefined,
          objective: mainObjective || undefined,
        }
      : stage === "planning"
        ? {
            proposed_business: ideaTitle,
            launch_date: launchDate || undefined,
            launch_timeline_months: Number(launchMonths) || 3,
            investment_readiness: stageSnapshot.budgetFit,
            supplier_needs: supplierNeeds || stageSnapshot.supplierKeywords.join(", "),
            expected_monthly_costs_inr: stageSnapshot.monthlyCashRequirementInr,
            sample_startup_inr: stageSnapshot.startupInvestmentInr,
            break_even_orders: stageSnapshot.breakEvenOrders,
            city_id: cityId,
            budget_inr: numericBudget,
          }
        : {
            current_monthly_revenue_inr: ongoingSummary.revenue,
            current_monthly_costs_inr: ongoingSummary.expenses,
            current_monthly_profit_inr: ongoingSummary.profit,
            current_margin_pct:
              ongoingSummary.marginPct !== null
                ? Number(ongoingSummary.marginPct.toFixed(1))
                : null,
            monthly_orders: ongoingOrders.trim() ? Number(ongoingOrders) : undefined,
            active_customers: ongoingCustomers.trim() ? Number(ongoingCustomers) : undefined,
            inventory_note: inventoryNote || undefined,
            city_id: cityId,
          };

  return (
    <div className="flex flex-col gap-5" data-testid="stage-radar-panel">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab("stage")}
          className={cn(
            "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
            activeTab === "stage"
              ? "border-ink bg-ink text-linen"
              : "border-ice bg-surface text-ink hover:bg-cotton",
          )}
        >
          <Layers className="size-4" strokeWidth={1.5} aria-hidden="true" />
          Stage-Aware Analysis
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("discover")}
          data-testid="tab-discover-idea"
          className={cn(
            "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
            activeTab === "discover"
              ? "border-ink bg-ink text-linen"
              : "border-ice bg-surface text-ink hover:bg-cotton",
          )}
        >
          <Compass className="size-4" strokeWidth={1.5} aria-hidden="true" />
          Discover My Business Idea
        </button>
      </div>

      {activeTab === "stage" ? (
        <div className="flex flex-col gap-5">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="font-display text-xl text-ink">
                    Business Stage Intelligence
                  </CardTitle>
                  <Badge variant="powder" className="uppercase">
                    {stage}
                  </Badge>
                </div>
                <CardDescription>
                  Tailored guidance for IDEA, PLANNING, and ONGOING businesses — zero fake
                  historical revenue for new ideas.
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Business stage">
                {(["idea", "planning", "ongoing"] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStage(s)}
                    data-testid={`stage-btn-${s}`}
                    className={cn(
                      "min-h-9 rounded-md border px-3 text-xs font-semibold uppercase",
                      stage === s
                        ? "border-ink bg-ink text-linen"
                        : "border-ice bg-surface text-ink hover:bg-cotton",
                    )}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </CardHeader>

            <CardContent className="flex flex-col gap-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="stage-cat" className="type-small font-medium text-ink">
                    Business Category
                  </label>
                  <select
                    id="stage-cat"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value as BusinessCategoryId)}
                    className="min-h-11 rounded-md border border-ice bg-surface px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                  >
                    {BUSINESS_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="stage-city" className="type-small font-medium text-ink">
                    City (Madhya Pradesh)
                  </label>
                  <select
                    id="stage-city"
                    value={cityId}
                    onChange={(e) => setCityId(e.target.value as MpCityId)}
                    className="min-h-11 rounded-md border border-ice bg-surface px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                  >
                    {SUPPORTED_CITIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}, {c.state}
                      </option>
                    ))}
                  </select>
                </div>

                <Input
                  label="Available budget (₹)"
                  type="number"
                  min={0}
                  step={10000}
                  value={workingBudget}
                  onChange={(e) => setWorkingBudget(e.target.value)}
                />
              </div>

              {stage === "idea" && (
                <div className="flex flex-col gap-4" data-testid="stage-idea-view">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <Input
                      label="Proposed offering"
                      value={offering}
                      onChange={(e) => setOffering(e.target.value)}
                      placeholder="e.g. Specialty coffee & snacks"
                    />
                    <Input
                      label="Target customers"
                      value={targetCustomers}
                      onChange={(e) => setTargetCustomers(e.target.value)}
                      placeholder="e.g. College students"
                    />
                    <Input
                      label="Your experience / skills"
                      value={experience}
                      onChange={(e) => setExperience(e.target.value)}
                      placeholder="e.g. First-time founder"
                    />
                    <Input
                      label="Main business objective"
                      value={mainObjective}
                      onChange={(e) => setMainObjective(e.target.value)}
                      placeholder="e.g. Side income / test demand"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                    <MiniComparisonBars
                      label="Budget vs sample setup & monthly cash (Assumption)"
                      items={[
                        { name: "Your budget", value: numericBudget, tone: "powder" },
                        {
                          name: "Sample startup cost",
                          value: stageSnapshot.startupInvestmentInr,
                          tone: "ink",
                        },
                        {
                          name: "Sample monthly cash need",
                          value: stageSnapshot.monthlyCashRequirementInr,
                          tone: "cotton",
                        },
                      ]}
                    />

                    <div className="flex flex-col justify-between gap-3 rounded-lg border border-ice bg-linen/50 p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-ink">Idea Summary & Budget Suitability</p>
                        <div className="flex items-center gap-1.5">
                          <Badge variant="neutral" className="tracking-normal normal-case">
                            {BUDGET_STATUS_LABELS[stageSnapshot.budgetFit]}
                          </Badge>
                          <ProvenanceBadge provenance="assumption" />
                        </div>
                      </div>
                      <p className="text-ink-muted">
                        <strong>{ideaTitle}</strong> ({stageSnapshot.categoryName} in{" "}
                        {stageSnapshot.cityName}). Target customers:{" "}
                        {targetCustomers || stageSnapshot.targetCustomers}
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="rounded-md border border-ice bg-surface p-2">
                          <p className="text-[11px] text-ink-muted">Sample price assumption</p>
                          <p className="type-numeric font-semibold text-ink">
                            {formatInr(stageSnapshot.suggestedSellingPriceInr)}
                          </p>
                        </div>
                        <div className="rounded-md border border-ice bg-surface p-2">
                          <p className="text-[11px] text-ink-muted">Budget vs setup</p>
                          <p className="type-numeric font-semibold text-ink">
                            {stageSnapshot.budgetDeltaInr >= 0 ? "+" : ""}
                            {formatInr(stageSnapshot.budgetDeltaInr)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 text-xs md:grid-cols-3">
                    <div className="rounded-lg border border-ice bg-surface p-3">
                      <p className="font-semibold text-ink">Possible products / services</p>
                      <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-ink-muted">
                        {stageSnapshot.possibleOfferings.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-lg border border-ice bg-surface p-3">
                      <p className="font-semibold text-ink">Key risks to check early</p>
                      <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-ink-muted">
                        {stageSnapshot.risks.map((risk) => (
                          <li key={risk}>{risk}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-lg border border-ice bg-surface p-3">
                      <p className="font-semibold text-ink">Validation & next action</p>
                      <ol className="mt-1.5 list-decimal space-y-0.5 pl-4 text-ink-muted">
                        <li>Collect 3 real vendor quotes in {stageSnapshot.cityName}.</li>
                        <li>Interview 10–15 target buyers before buying stock.</li>
                        <li>Replace sample assumptions in Finance Planner.</li>
                      </ol>
                    </div>
                  </div>
                </div>
              )}

              {stage === "planning" && (
                <div className="flex flex-col gap-4" data-testid="stage-planning-view">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <Input
                      label="Target launch date"
                      type="date"
                      value={launchDate}
                      onChange={(e) => setLaunchDate(e.target.value)}
                    />
                    <Input
                      label="Timeline (months)"
                      type="number"
                      min={1}
                      max={60}
                      value={launchMonths}
                      onChange={(e) => setLaunchMonths(e.target.value)}
                    />
                    <Input
                      label="Expected monthly fixed cost (₹)"
                      type="number"
                      min={0}
                      value={expectedMonthlyCost}
                      onChange={(e) => setExpectedMonthlyCost(e.target.value)}
                      placeholder={String(stageSnapshot.monthlyFixedCostsInr)}
                    />
                    <Input
                      label="Supplier needs"
                      value={supplierNeeds}
                      onChange={(e) => setSupplierNeeds(e.target.value)}
                      placeholder="e.g. Packaging, bulk stock"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                    <MiniComparisonBars
                      label="Launch budget & monthly cost breakdown (Assumption)"
                      items={[
                        {
                          name: "Initial setup estimate",
                          value: stageSnapshot.startupInvestmentInr,
                          tone: "ink",
                        },
                        {
                          name: "Monthly fixed overhead",
                          value: stageSnapshot.monthlyFixedCostsInr,
                          tone: "powder",
                        },
                        {
                          name: "Monthly variable + ads",
                          value:
                            stageSnapshot.monthlyVariableCostsInr + stageSnapshot.monthlyAdSpendInr,
                          tone: "cotton",
                        },
                      ]}
                    />

                    <div className="flex flex-col gap-2 rounded-lg border border-ice bg-linen/50 p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-ink">Launch Readiness Summary</p>
                        <ProvenanceBadge provenance="assumption" />
                      </div>
                      <dl className="grid grid-cols-2 gap-2">
                        <div className="rounded-md border border-ice bg-surface p-2">
                          <dt className="text-[11px] text-ink-muted">Suggested price</dt>
                          <dd className="type-numeric font-semibold text-ink">
                            {formatInr(stageSnapshot.suggestedSellingPriceInr)}
                          </dd>
                        </div>
                        <div className="rounded-md border border-ice bg-surface p-2">
                          <dt className="text-[11px] text-ink-muted">Break-even orders/mo</dt>
                          <dd className="type-numeric font-semibold text-ink">
                            {stageSnapshot.breakEvenOrders !== null
                              ? stageSnapshot.breakEvenOrders
                              : "Not viable"}
                          </dd>
                        </div>
                        <div className="rounded-md border border-ice bg-surface p-2">
                          <dt className="text-[11px] text-ink-muted">Budget status</dt>
                          <dd className="font-semibold text-ink">
                            {BUDGET_STATUS_LABELS[stageSnapshot.budgetFit]}
                          </dd>
                        </div>
                        <div className="rounded-md border border-ice bg-surface p-2">
                          <dt className="text-[11px] text-ink-muted">Launch window</dt>
                          <dd className="font-semibold text-ink">
                            {launchDate || `${Number(launchMonths) || 3} months`}
                          </dd>
                        </div>
                      </dl>
                      <p className="text-ink-muted">
                        <strong>Supplier keywords:</strong>{" "}
                        {supplierNeeds || stageSnapshot.supplierKeywords.join(", ")}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {stage === "ongoing" && (
                <div className="flex flex-col gap-4" data-testid="stage-ongoing-view">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    <Input
                      label="Actual monthly revenue (₹)"
                      type="number"
                      min={0}
                      value={ongoingRev}
                      onChange={(e) => setOngoingRev(e.target.value)}
                      placeholder="Real figure"
                    />
                    <Input
                      label="Actual monthly expenses (₹)"
                      type="number"
                      min={0}
                      value={ongoingExp}
                      onChange={(e) => setOngoingExp(e.target.value)}
                      placeholder="Real figure"
                    />
                    <Input
                      label="Monthly sales / orders"
                      type="number"
                      min={0}
                      value={ongoingOrders}
                      onChange={(e) => setOngoingOrders(e.target.value)}
                      placeholder="Optional"
                    />
                    <Input
                      label="Active customers"
                      type="number"
                      min={0}
                      value={ongoingCustomers}
                      onChange={(e) => setOngoingCustomers(e.target.value)}
                      placeholder="Optional"
                    />
                    <Input
                      label="Inventory note"
                      value={inventoryNote}
                      onChange={(e) => setInventoryNote(e.target.value)}
                      placeholder="Optional"
                    />
                  </div>

                  {ongoingSummary.missingNote ? (
                    <Banner variant="info" title="Real operating figures needed">
                      <p className="type-small text-ink-muted">{ongoingSummary.missingNote}</p>
                    </Banner>
                  ) : (
                    <div className="flex flex-col gap-3">
                      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                        <MiniComparisonBars
                          label="Actual monthly performance (user-entered)"
                          items={[
                            {
                              name: "Monthly revenue",
                              value: ongoingSummary.revenue ?? 0,
                              tone: "powder",
                            },
                            {
                              name: "Monthly expenses",
                              value: ongoingSummary.expenses ?? 0,
                              tone: "ink",
                            },
                            {
                              name: "Net profit / loss",
                              value: ongoingSummary.profit ?? 0,
                              tone: "cotton",
                            },
                          ]}
                        />
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-1">
                          <div className="rounded-lg border border-ice bg-linen/60 p-3">
                            <p className="type-label text-ink-muted">Profit / loss</p>
                            <p className="type-numeric text-lg font-semibold text-ink">
                              {formatInr(ongoingSummary.profit ?? 0)}
                            </p>
                          </div>
                          <div className="rounded-lg border border-ice bg-linen/60 p-3">
                            <p className="type-label text-ink-muted">Net margin</p>
                            <p className="type-numeric text-lg font-semibold text-ink">
                              {ongoingSummary.marginPct !== null
                                ? `${ongoingSummary.marginPct.toFixed(1)}%`
                                : "—"}
                            </p>
                          </div>
                          <div className="rounded-lg border border-ice bg-linen/60 p-3">
                            <p className="type-label text-ink-muted">Focus mode</p>
                            <p className="text-sm font-semibold text-ink">
                              {ongoingSummary.isLoss ? "Loss recovery" : "Profit & growth"}
                            </p>
                          </div>
                        </div>
                      </div>

                      {ongoingSummary.levers.length > 0 && (
                        <div className="flex flex-col gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="type-small font-semibold text-ink">
                              {ongoingSummary.isLoss
                                ? "Deterministic loss-recovery levers"
                                : "Deterministic profit & growth levers"}
                            </p>
                            <ProvenanceBadge provenance="assumption" />
                          </div>
                          <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                            {ongoingSummary.levers.slice(0, 3).map((lever) => (
                              <div
                                key={lever.id}
                                className="flex flex-col gap-1 rounded-lg border border-ice bg-surface p-3 text-xs"
                              >
                                <p className="font-semibold text-ink">{lever.title}</p>
                                <p className="text-ink-muted">{lever.action}</p>
                                <p className="type-numeric mt-auto pt-1 font-semibold text-ink">
                                  Impact: {lever.deltaProfitInr >= 0 ? "+" : ""}
                                  {formatInr(lever.deltaProfitInr)} / mo
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <p className="text-xs text-ink-muted">
                        Multi-month revenue and expense trends require saved monthly history —
                        FLUXORA never fabricates past trends.
                      </p>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {signalIntegrity.map((sig) => (
                  <div
                    key={sig.key}
                    className="flex flex-col gap-1 rounded-lg border border-ice bg-linen/40 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-ink">{sig.label}</span>
                      {(sig.status === "live" ||
                        sig.status === "cached" ||
                        sig.status === "sample" ||
                        sig.status === "assumption") && <ProvenanceBadge provenance={sig.status} />}
                    </div>
                    <p className="font-semibold text-ink">{sig.displayValue}</p>
                    <p className="text-[11px] text-ink-muted">{sig.note}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <ContextualAiPanel
            mode={mode}
            target={aiTarget}
            title={`${stage.toUpperCase()} Stage AI Analysis`}
            description={`Grounded ${stage}-stage explanation for ${category?.name ?? "your business"} in ${city?.name ?? "your city"}.`}
            ideaId={ideaId}
            categoryId={categoryId}
            cityId={cityId}
            businessStage={stage}
            contextData={stageContextData}
            demoSummaryLines={[
              `Stage: ${stage.toUpperCase()} · ${category?.name ?? ""} · ${city?.name ?? ""}.`,
              `Stated budget: ${formatInr(numericBudget)}.`,
              "Sourced signals are kept distinct from user assumptions.",
            ]}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-5" data-testid="discover-idea-panel">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <Sparkles className="size-4 text-ink" strokeWidth={1.5} aria-hidden="true" />
                <CardTitle className="font-display text-xl text-ink">
                  Discover My Business Idea
                </CardTitle>
                <Badge variant="neutral" className="tracking-normal normal-case">
                  Explore from scratch
                </Badge>
              </div>
              <CardDescription>
                Answer 6 quick questions to shortlist 3–5 suitable ideas across FLUXORA&apos;s 15
                categories and 5 Madhya Pradesh cities. Financial estimates use deterministic sample
                assumptions — never fabricated demand.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="flex flex-col gap-1">
                  <label htmlFor="disc-city" className="type-small font-medium text-ink">
                    1. Preferred city
                  </label>
                  <select
                    id="disc-city"
                    value={discCity}
                    onChange={(e) => setDiscCity(e.target.value as MpCityId)}
                    className="min-h-11 rounded-md border border-ice bg-surface px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                  >
                    {SUPPORTED_CITIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}, {c.state}
                      </option>
                    ))}
                  </select>
                </div>

                <Input
                  label="2. Available budget (₹)"
                  type="number"
                  min={10000}
                  step={10000}
                  value={discBudget}
                  onChange={(e) => setDiscBudget(e.target.value)}
                />

                <div className="flex flex-col gap-1">
                  <label htmlFor="disc-commit" className="type-small font-medium text-ink">
                    5. Time commitment
                  </label>
                  <select
                    id="disc-commit"
                    value={discCommitment}
                    onChange={(e) => setDiscCommitment(e.target.value as CommitmentMode)}
                    className="min-h-11 rounded-md border border-ice bg-surface px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                  >
                    <option value="full_time">Full-time</option>
                    <option value="part_time">Part-time</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="disc-risk" className="type-small font-medium text-ink">
                    6. Risk comfort
                  </label>
                  <select
                    id="disc-risk"
                    value={discRisk}
                    onChange={(e) => setDiscRisk(e.target.value as RiskTolerance)}
                    className="min-h-11 rounded-md border border-ice bg-surface px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                  >
                    <option value="low">Low risk</option>
                    <option value="medium">Medium risk</option>
                    <option value="high">High risk</option>
                  </select>
                </div>
              </div>

              <Input
                label="4. Experience or skills (optional)"
                value={discExperience}
                onChange={(e) => setDiscExperience(e.target.value)}
                placeholder="e.g. cooking, retail, cafe, clothing, repair"
              />

              <div className="flex flex-col gap-1.5">
                <span className="type-small font-medium text-ink">
                  3. Business interests (pick any)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {BUSINESS_CATEGORIES.map((cat) => {
                    const active = discInterests.includes(cat.id);
                    return (
                      <Button
                        key={cat.id}
                        type="button"
                        size="sm"
                        variant={active ? "primary" : "outline"}
                        onClick={() => toggleInterest(cat.id)}
                      >
                        {cat.name}
                      </Button>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {discovered.map((item) => (
              <Card key={item.categoryId} data-testid={`discovered-${item.categoryId}`}>
                <CardHeader className="gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="powder" className="type-numeric">
                        Fit {item.fitScore}/100
                      </Badge>
                      <Badge variant="neutral" className="tracking-normal normal-case">
                        {BUDGET_STATUS_LABELS[item.budgetStatus]}
                      </Badge>
                      <Badge variant="neutral" className="tracking-normal normal-case">
                        {item.cityName}, MP
                      </Badge>
                    </div>
                    <ProvenanceBadge provenance="assumption" />
                  </div>
                  <CardTitle className="font-display text-lg text-ink">{item.name}</CardTitle>
                  <CardDescription>{item.targetCustomers}</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3 text-xs">
                  <div className="grid grid-cols-2 gap-2 rounded-lg border border-ice bg-linen/60 p-3 sm:grid-cols-4">
                    <div>
                      <p className="text-ink-muted">Sample setup</p>
                      <p className="type-numeric font-semibold text-ink">
                        {formatInr(item.estimatedStartupInr)}
                      </p>
                    </div>
                    <div>
                      <p className="text-ink-muted">Sample price</p>
                      <p className="type-numeric font-semibold text-ink">
                        {formatInr(item.sampleSellingPriceInr)}
                      </p>
                    </div>
                    <div>
                      <p className="text-ink-muted">Est. revenue</p>
                      <p className="type-numeric font-semibold text-ink">
                        {formatInr(item.estimatedMonthlyRevenueInr)}
                      </p>
                    </div>
                    <div>
                      <p className="text-ink-muted">Est. profit</p>
                      <p className="type-numeric font-semibold text-ink">
                        {formatInr(item.estimatedMonthlyProfitInr)}
                      </p>
                    </div>
                  </div>

                  <div>
                    <p className="font-semibold text-ink">Possible products / services</p>
                    <p className="mt-0.5 text-ink-muted">{item.possibleOfferings.join(" · ")}</p>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <p className="font-semibold text-ink">Why it may suit you</p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-ink-muted">
                        {item.fitReasons.map((r) => (
                          <li key={r}>{r}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="font-semibold text-ink">Risks to watch</p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-ink-muted">
                        {item.risks.map((risk) => (
                          <li key={risk}>{risk}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 border-t border-ice pt-2.5 sm:grid-cols-2">
                    <div>
                      <p className="font-semibold text-ink">Supplier needs</p>
                      <p className="mt-0.5 text-ink-muted">{item.supplierKeywords.join(", ")}</p>
                    </div>
                    <div>
                      <p className="font-semibold text-ink">Legal checklist starters</p>
                      <ul className="mt-0.5 list-disc space-y-0.5 pl-4 text-ink-muted">
                        {item.legalItems.map((leg) => (
                          <li key={leg.id}>{leg.title}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 border-t border-ice pt-2.5 sm:grid-cols-2">
                    <div>
                      <p className="font-semibold text-ink">First validation tasks</p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-ink-muted">
                        {item.validationTasks.map((t) => (
                          <li key={t}>{t}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="font-semibold text-ink">Recommended next steps</p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-ink-muted">
                        {item.nextSteps.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
