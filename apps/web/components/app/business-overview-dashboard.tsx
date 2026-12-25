"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CircleDashed,
  Clock,
  Compass,
  TrendingUp,
} from "lucide-react";

import { ContextualAiPanel } from "@/components/app/contextual-ai-panel";
import { WORKSPACE_MODULES } from "@/components/app/workspace-nav";
import {
  Badge,
  Banner,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ProvenanceBadge,
  Skeleton,
} from "@/components/ui";
import {
  buildBusinessDashboardModel,
  type DashboardProvenance,
  type DashboardSnapshotInput,
  type ModuleStatus,
} from "@/lib/business-dashboard";
import { formatInr } from "@/lib/finance";
import { cn } from "@/lib/utils";

// Lazy-load Recharts visuals with fallback heights matching each chart container to avoid CLS.
const ChartFallback = () => <Skeleton className="h-52 w-full rounded-lg" />;
const ChartFallbackTall = () => <Skeleton className="h-56 w-full rounded-lg" />;

const BudgetAllocationChart = dynamic(
  () =>
    import("@/components/charts/overview-dashboard-charts").then((m) => m.BudgetAllocationChart),
  { ssr: false, loading: ChartFallback },
);
const StartupCostBreakdownChart = dynamic(
  () =>
    import("@/components/charts/overview-dashboard-charts").then(
      (m) => m.StartupCostBreakdownChart,
    ),
  { ssr: false, loading: ChartFallbackTall },
);
const ValidationProgressChart = dynamic(
  () =>
    import("@/components/charts/overview-dashboard-charts").then((m) => m.ValidationProgressChart),
  { ssr: false, loading: ChartFallback },
);
const RevenueVsExpensesChart = dynamic(
  () =>
    import("@/components/charts/overview-dashboard-charts").then((m) => m.RevenueVsExpensesChart),
  { ssr: false, loading: ChartFallbackTall },
);
const BreakEvenChart = dynamic(
  () => import("@/components/charts/overview-dashboard-charts").then((m) => m.BreakEvenChart),
  { ssr: false, loading: ChartFallbackTall },
);
const ScenarioComparisonChart = dynamic(
  () =>
    import("@/components/charts/overview-dashboard-charts").then((m) => m.ScenarioComparisonChart),
  { ssr: false, loading: ChartFallbackTall },
);
const HistoricalTrendChart = dynamic(
  () => import("@/components/charts/overview-dashboard-charts").then((m) => m.HistoricalTrendChart),
  { ssr: false, loading: ChartFallbackTall },
);

export interface SwitchableBusinessItem {
  id: string;
  title: string;
  stageLabel: string;
}

export interface BusinessOverviewDashboardProps {
  mode: "demo" | "app";
  snapshot: DashboardSnapshotInput;
  availableBusinesses?: readonly SwitchableBusinessItem[];
}

function renderProvenanceChip(provenance: DashboardProvenance) {
  if (
    provenance === "live" ||
    provenance === "cached" ||
    provenance === "sample" ||
    provenance === "assumption"
  ) {
    return <ProvenanceBadge provenance={provenance} className="px-2 py-0.5 text-[10px]" />;
  }
  return (
    <Badge variant="neutral" className="px-2 py-0.5 text-[10px] tracking-normal normal-case">
      {provenance === "saved" ? "Saved" : "Unavailable"}
    </Badge>
  );
}

function moduleStatusIcon(status: ModuleStatus) {
  if (status === "completed") {
    return (
      <CheckCircle2 className="size-4 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
    );
  }
  if (status === "needs_attention") {
    return (
      <AlertTriangle className="size-4 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
    );
  }
  if (status === "in_progress") {
    return (
      <Clock className="size-4 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
    );
  }
  return (
    <CircleDashed className="size-4 shrink-0 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
  );
}

function moduleBadgeVariant(status: ModuleStatus): "powder" | "neutral" | "assumption" {
  if (status === "completed") return "powder";
  if (status === "needs_attention") return "assumption";
  return "neutral";
}

function formatDateShort(iso?: string | null): string {
  if (!iso) return "Not updated yet";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function BusinessOverviewDashboard({
  mode,
  snapshot,
  availableBusinesses = [],
}: BusinessOverviewDashboardProps) {
  const router = useRouter();
  const model = React.useMemo(() => buildBusinessDashboardModel(snapshot), [snapshot]);

  const iconBySlug = React.useMemo(
    () => new Map(WORKSPACE_MODULES.map((m) => [m.slug, m.Icon])),
    [],
  );

  const aiTarget =
    model.header.stage === "idea"
      ? "stage_idea"
      : model.header.stage === "planning"
        ? "stage_planning"
        : "stage_ongoing";

  const showSwitcher = mode === "app" && availableBusinesses.length > 1;

  return (
    <div className="flex flex-col gap-6" data-testid={`overview-stage-${model.header.stage}`}>
      {/* 1. Business Header */}
      <section className="rounded-xl border border-ice bg-surface p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <p className="type-label text-ink-muted">
                {mode === "demo" ? "Business overview · Guest demo" : "Business overview"}
              </p>
              <Badge variant="powder" className="uppercase">
                {model.header.stageLabel} Stage
              </Badge>
              {model.header.isSample && <ProvenanceBadge provenance="sample" />}
            </div>
            <h1 className="type-h1 break-words text-ink">{model.header.title}</h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
              <span className="font-medium text-ink">{model.header.categoryName}</span>
              <span aria-hidden="true">·</span>
              <span>
                {model.header.cityLabel}
                {model.header.district &&
                !model.header.cityLabel.toLowerCase().includes(model.header.district.toLowerCase())
                  ? ` (${model.header.district} district)`
                  : ""}
              </span>
              <span aria-hidden="true">·</span>
              <span className="type-numeric">
                Initial Budget:{" "}
                <strong className="text-ink">{formatInr(model.header.budgetInr)}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>Updated: {formatDateShort(model.header.updatedAt)}</span>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center lg:shrink-0">
            {showSwitcher && (
              <div className="flex flex-col gap-1">
                <label htmlFor="business-switcher" className="sr-only">
                  Switch business
                </label>
                <select
                  id="business-switcher"
                  value={model.header.id}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    if (nextId && nextId !== model.header.id) {
                      router.push(`/app/ideas/${nextId}`);
                    }
                  }}
                  className="min-h-11 rounded-md border border-ice bg-surface px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                >
                  {availableBusinesses.map((biz) => (
                    <option key={biz.id} value={biz.id}>
                      {biz.title} ({biz.stageLabel})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <Button asChild size="md" className="shrink-0">
              <Link href={`${snapshot.basePath.replace(/\/+$/, "")}/radar`}>
                <Compass className="size-4" strokeWidth={1.5} aria-hidden="true" />
                Open Stage Radar
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {model.simulationOutOfDate && (
        <Banner variant="warning" title="Saved simulation is out of date">
          <p className="type-small text-ink-muted">
            Finance inputs were updated after your last Decision Simulator run. Re-run the simulator
            to refresh downside scenarios.
          </p>
        </Banner>
      )}

      {/* 2. Four Stage-Specific KPI Cards */}
      <section
        aria-label="Key metrics"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        {model.kpis.map((kpi) => (
          <Card key={kpi.id} className="border-ice bg-surface">
            <CardHeader className="gap-2 pb-2">
              <div className="flex items-start justify-between gap-2">
                <p className="type-label text-ink-muted">{kpi.label}</p>
                {renderProvenanceChip(kpi.provenance)}
              </div>
              <p className="type-numeric font-display text-2xl font-bold tracking-tight text-ink">
                {kpi.value}
              </p>
            </CardHeader>
            <CardContent className="pt-0">
              <p className="text-xs text-ink-muted">{kpi.sublabel}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      {/* 3. Primary Stage Body + Recommended Action Center */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="flex flex-col gap-6 xl:col-span-8">
          {/* IDEA STAGE SECTIONS */}
          {model.header.stage === "idea" && (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="font-display text-lg">Budget Allocation</CardTitle>
                      {renderProvenanceChip(model.startupCostProvenance)}
                    </div>
                    <CardDescription>
                      Initial budget versus estimated setup cost (no historical revenue shown).
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <BudgetAllocationChart data={model.charts.budgetAllocation} />
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="font-display text-lg">
                        Estimated Startup Costs
                      </CardTitle>
                      {renderProvenanceChip(model.startupCostProvenance)}
                    </div>
                    <CardDescription>
                      Deterministic line items from{" "}
                      {model.startupCostProvenance === "saved"
                        ? "saved Finance inputs."
                        : "editable category assumptions."}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <StartupCostBreakdownChart data={model.startupCosts} />
                  </CardContent>
                </Card>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="font-display text-lg">Opportunity Snapshot</CardTitle>
                    <CardDescription>
                      Live/cached signals stay strictly separated from assumptions.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-2.5 text-xs">
                    <div className="flex items-start justify-between gap-2 rounded-lg border border-ice bg-linen/50 p-3">
                      <div>
                        <p className="font-semibold text-ink">Search interest</p>
                        <p className="text-ink-muted">{model.opportunitySnapshot.trendsNote}</p>
                      </div>
                      {renderProvenanceChip(model.opportunitySnapshot.trendsStatus)}
                    </div>
                    <div className="flex items-start justify-between gap-2 rounded-lg border border-ice bg-linen/50 p-3">
                      <div>
                        <p className="font-semibold text-ink">Competition signals</p>
                        <p className="text-ink-muted">
                          {model.opportunitySnapshot.competitionNote}
                        </p>
                      </div>
                      {renderProvenanceChip(model.opportunitySnapshot.competitionStatus)}
                    </div>
                    <div className="flex items-start justify-between gap-2 rounded-lg border border-ice bg-linen/50 p-3">
                      <div>
                        <p className="font-semibold text-ink">City supplier availability</p>
                        <p className="text-ink-muted">{model.opportunitySnapshot.supplierNote}</p>
                      </div>
                      {renderProvenanceChip(model.opportunitySnapshot.supplierStatus)}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="font-display text-lg">Validation Progress</CardTitle>
                    <CardDescription>
                      Modules completed from persisted database records only.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ValidationProgressChart data={model.charts.validationProgress} />
                  </CardContent>
                </Card>
              </div>
            </>
          )}

          {/* PLANNING STAGE SECTIONS */}
          {model.header.stage === "planning" && (
            <>
              <Card>
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="font-display text-lg">Launch Readiness</CardTitle>
                      <CardDescription>
                        Computed strictly from saved module records (
                        {model.launchReadiness.completedModules}/
                        {model.launchReadiness.totalModules} completed).
                      </CardDescription>
                    </div>
                    <Badge variant="powder" className="type-numeric">
                      {model.launchReadiness.pct}% ready
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {[
                    { label: "Financial model", ready: model.launchReadiness.financeReady },
                    { label: "Pricing / margin", ready: model.launchReadiness.pricingReady },
                    { label: "Supplier shortlist", ready: model.launchReadiness.supplierReady },
                    { label: "Legal checklist", ready: model.launchReadiness.legalReady },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="flex flex-col gap-1 rounded-lg border border-ice bg-linen/50 p-3 text-xs"
                    >
                      <span className="font-medium text-ink">{item.label}</span>
                      <span className="text-ink-muted">{item.ready ? "Ready" : "Pending"}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="font-display text-lg">
                        Projected Revenue vs Expenses
                      </CardTitle>
                      {renderProvenanceChip(model.financeProvenance)}
                    </div>
                    <CardDescription>Estimate only — not actual operating results.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <RevenueVsExpensesChart data={model.charts.revenueVsExpenses} />
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="font-display text-lg">Break-even Curve</CardTitle>
                      {renderProvenanceChip(model.financeProvenance)}
                    </div>
                    <CardDescription>
                      Single-source deterministic calculation from finance.ts.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <BreakEvenChart
                      data={model.charts.breakEvenSeries}
                      breakEvenOrders={model.charts.breakEvenOrders}
                    />
                  </CardContent>
                </Card>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="font-display text-lg">
                      Estimated Profit Scenarios
                    </CardTitle>
                    <CardDescription>
                      Saved Monte Carlo P10 / P50 / P90 range from Decision Simulator.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ScenarioComparisonChart data={model.charts.scenarioComparison} />
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="font-display text-lg">Investment Allocation</CardTitle>
                    <CardDescription>
                      Startup requirement versus stated initial budget.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <BudgetAllocationChart data={model.charts.budgetAllocation} />
                  </CardContent>
                </Card>
              </div>
            </>
          )}

          {/* ONGOING STAGE SECTIONS */}
          {model.header.stage === "ongoing" && (
            <>
              <Card>
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="font-display text-lg">Business Health</CardTitle>
                      <CardDescription>{model.health.formulaNote}</CardDescription>
                    </div>
                    <Badge
                      variant={
                        model.health.status === "profitable"
                          ? "powder"
                          : model.health.status === "loss_making"
                            ? "assumption"
                            : "neutral"
                      }
                    >
                      {model.health.label}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  {model.health.status === "insufficient_data" ? (
                    <Banner variant="info" title="Actual monthly figures not saved yet">
                      <p className="type-small text-ink-muted">
                        Open Stage Radar or Finance Planner to record real monthly revenue and
                        expenses. FLUXORA never invents operating history.
                      </p>
                    </Banner>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <RevenueVsExpensesChart data={model.charts.revenueVsExpenses} />
                      <HistoricalTrendChart data={model.charts.historicalSeries} />
                    </div>
                  )}
                </CardContent>
              </Card>

              {model.levers.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="font-display text-lg">
                        {model.health.status === "loss_making"
                          ? "Loss-Recovery Recommendations"
                          : "Growth & Margin Levers"}
                      </CardTitle>
                      <ProvenanceBadge provenance="assumption" />
                    </div>
                    <CardDescription>
                      Deterministic sensitivity estimates calculated by finance.ts.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    {model.levers.slice(0, 3).map((lever) => (
                      <div
                        key={lever.id}
                        className="flex flex-col gap-1 rounded-lg border border-ice bg-linen/50 p-3 text-xs"
                      >
                        <p className="flex items-center gap-1.5 font-semibold text-ink">
                          <TrendingUp
                            className="size-3.5 shrink-0"
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                          {lever.title}
                        </p>
                        <p className="text-ink-muted">{lever.action}</p>
                        <p className="type-numeric mt-auto pt-1 font-semibold text-ink">
                          {lever.deltaProfitInr >= 0 ? "+" : ""}
                          {formatInr(lever.deltaProfitInr)} / mo
                        </p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </div>

        {/* Right column: Your Next Best Actions */}
        <aside className="flex flex-col gap-6 xl:col-span-4">
          <Card className="border-ink bg-ink text-linen shadow-md">
            <CardHeader className="gap-1.5 pb-3">
              <p className="type-label text-powder">Recommended Action Center</p>
              <CardTitle className="font-display text-xl text-linen">
                Your Next Best Actions
              </CardTitle>
              <CardDescription className="text-linen/80">
                Prioritized for your {model.header.stageLabel} stage and actual completion state.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2.5">
              {model.recommendedActions.map((action, idx) => (
                <Link
                  key={action.id}
                  href={action.href}
                  className="group flex flex-col gap-1 rounded-lg border border-linen/15 bg-linen/5 p-3 transition-colors hover:bg-linen/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-powder motion-reduce:transition-none"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-sm font-semibold text-linen">
                      <span className="type-numeric inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-powder text-[11px] font-bold text-ink">
                        {idx + 1}
                      </span>
                      {action.title}
                    </span>
                    <ArrowRight
                      className="size-4 shrink-0 text-powder transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                  </div>
                  <p className="pl-7 text-xs text-linen/75">{action.description}</p>
                </Link>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="font-display text-lg">Risks &amp; Opportunities</CardTitle>
              <CardDescription>{model.categoryHighlights.categoryName} context</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-xs">
              <div>
                <p className="font-semibold text-ink">Opportunities &amp; focus areas</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-ink-muted">
                  {model.categoryHighlights.focusAreas.slice(0, 3).map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-semibold text-ink">Major risks to watch</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-ink-muted">
                  {model.categoryHighlights.riskThemes.slice(0, 3).map((risk) => (
                    <li key={risk}>{risk}</li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="font-display text-lg">Selected Business Information</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                <div>
                  <dt className="text-ink-muted">Category</dt>
                  <dd className="font-medium text-ink">{model.header.categoryName}</dd>
                </div>
                <div>
                  <dt className="text-ink-muted">City</dt>
                  <dd className="font-medium text-ink">{model.header.cityLabel}</dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Stage</dt>
                  <dd className="font-medium text-ink">{model.header.stageLabel}</dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Budget</dt>
                  <dd className="type-numeric font-medium text-ink">
                    {formatInr(model.header.budgetInr)}
                  </dd>
                </div>
                {model.header.durationLabel && (
                  <div className="col-span-2">
                    <dt className="text-ink-muted">Operating duration</dt>
                    <dd className="font-medium text-ink">{model.header.durationLabel}</dd>
                  </div>
                )}
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="font-display text-lg">Recent Activity</CardTitle>
              <CardDescription>Only real saved workspace timestamps are shown.</CardDescription>
            </CardHeader>
            <CardContent className="text-xs">
              {model.recentActivity.length === 0 ? (
                <p className="text-ink-muted">No saved activity recorded yet.</p>
              ) : (
                <ul className="divide-y divide-ice">
                  {model.recentActivity.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-start justify-between gap-2 py-2 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-ink">{item.label}</p>
                        <p className="text-ink-muted">{item.detail}</p>
                      </div>
                      <span className="type-numeric shrink-0 text-[11px] text-ink-muted">
                        {formatDateShort(item.timestamp)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>

      {/* 4. Contextual AI Business Insights (never blocks core dashboard) */}
      <ContextualAiPanel
        mode={mode}
        target={aiTarget}
        title={`${model.header.stageLabel} Stage AI Business Insights`}
        description="Grounded Gemini explanation using only your saved business context and deterministic figures."
        ideaId={model.header.id}
        categoryId={snapshot.idea.categoryId ?? null}
        cityId={snapshot.idea.cityId ?? null}
        businessStage={model.header.stage}
        contextData={model.aiContext}
        demoSummaryLines={[
          `${model.header.title} · ${model.header.categoryName} · ${model.header.cityLabel} (${model.header.stageLabel} Stage).`,
          `Initial budget: ${formatInr(model.header.budgetInr)} · Estimated setup: ${formatInr(model.totalStartupCostInr)} (${model.startupCostProvenance}).`,
          `${model.launchReadiness.completedModules} of ${model.launchReadiness.totalModules} modules completed from persisted records.`,
        ]}
      />

      {/* 5. Six-Module Progress Tracker */}
      <Card>
        <CardHeader className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="font-display text-xl">Six-Module Progress Tracker</CardTitle>
            <CardDescription>
              Statuses update strictly from persisted module records — opening a page never marks it
              complete.
            </CardDescription>
          </div>
          <Badge variant="neutral" className="type-numeric self-start sm:self-center">
            {model.launchReadiness.completedModules}/{model.launchReadiness.totalModules} completed
          </Badge>
        </CardHeader>
        <CardContent>
          <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {model.moduleStatuses.map((mod, idx) => {
              const Icon = iconBySlug.get(mod.slug);
              return (
                <li key={mod.slug}>
                  <Link
                    href={mod.href}
                    className={cn(
                      "flex h-full min-h-11 flex-col gap-2 rounded-lg border p-3.5 transition-colors hover:bg-cotton focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none",
                      mod.status === "completed"
                        ? "border-powder bg-powder/15"
                        : mod.status === "needs_attention"
                          ? "border-taupe bg-linen/80"
                          : "border-ice bg-linen/50",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <span className="type-numeric inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-ice bg-surface text-xs text-ink">
                          {idx + 1}
                        </span>
                        {Icon && (
                          <Icon
                            className="size-4 shrink-0 text-ink-muted"
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                        )}
                        <span className="type-small font-semibold text-ink">{mod.label}</span>
                      </span>
                      {moduleStatusIcon(mod.status)}
                    </div>
                    <div className="flex items-center gap-2 pl-8">
                      <Badge
                        variant={moduleBadgeVariant(mod.status)}
                        className="px-2 py-0.5 text-[10px] tracking-normal normal-case"
                      >
                        {mod.statusLabel}
                      </Badge>
                    </div>
                    <p className="pl-8 text-xs text-ink-muted">{mod.reason}</p>
                  </Link>
                </li>
              );
            })}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}

export function BusinessOverviewSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading Business Overview">
      <Skeleton className="h-28 w-full rounded-xl" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Skeleton className="h-24 w-full rounded-lg" />
        <Skeleton className="h-24 w-full rounded-lg" />
        <Skeleton className="h-24 w-full rounded-lg" />
        <Skeleton className="h-24 w-full rounded-lg" />
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Skeleton className="h-80 w-full rounded-xl xl:col-span-8" />
        <Skeleton className="h-80 w-full rounded-xl xl:col-span-4" />
      </div>
      <Skeleton className="h-44 w-full rounded-xl" />
    </div>
  );
}
