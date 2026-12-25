"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Loader2, RotateCcw, Save, SlidersHorizontal, Trash2 } from "lucide-react";

import { ContextualAiPanel } from "@/components/app/contextual-ai-panel";
import { SimulatorDistributionChart } from "@/components/charts/simulator-distribution-chart";

const ScenarioComparisonChart = dynamic(
  () => import("@/components/charts/multi-business-charts").then((m) => m.ScenarioComparisonChart),
  { ssr: false, loading: () => <Skeleton className="h-56 w-full rounded-lg" /> },
);
import { buildScenarioComparisonData } from "@/lib/category-finance";
import { SimulatorRangeBar } from "@/components/charts/simulator-range-bar";
import { SimulatorTornadoChart } from "@/components/charts/simulator-tornado-chart";
import {
  Badge,
  Banner,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  ProvenanceBadge,
  Skeleton,
} from "@/components/ui";
import { useSimulation } from "@/hooks/use-simulation";
import {
  calculateFinance,
  formatInr,
  formatProbabilityPct,
  type FinanceInputs,
} from "@/lib/finance";
import { getCategoryById } from "@/lib/business-foundation";
import { formatOrderCount } from "@/lib/finance-form";
import {
  DEFAULT_SIMULATION_RUNS,
  DEFAULT_SIMULATION_SEED,
  SLIDER_DEBOUNCE_MS,
  type ScenarioOverrides,
} from "@/lib/simulator";
import {
  TORNADO_LABELS,
  ZERO_SCENARIO_OVERRIDES,
  boundsStateToDraft,
  buildMatchedBounds,
  buildSimulatorInputs,
  coerceSavedSimulation,
  formatSignedPct,
  getDemoBoundsState,
  parseBoundsDraft,
  resetVariableRangeDraft,
  type SavedSimulationRecord,
  type SimulatorBoundsDraft,
} from "@/lib/simulator-form";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { BusinessCategoryId, BusinessStageId, MpCityId } from "@/lib/business-foundation";
import { cn } from "@/lib/utils";

interface RangeSliderProps {
  id: string;
  label: string;
  valuePct: number;
  minPct: number;
  maxPct: number;
  stepPct: number;
  displayValue: string;
  helperText: string;
  onChange: (nextDecimal: number) => void;
}

function ScenarioSlider({
  id,
  label,
  valuePct,
  minPct,
  maxPct,
  stepPct,
  displayValue,
  helperText,
  onChange,
}: RangeSliderProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="type-small font-medium text-ink">
          {label}
        </label>
        <div className="flex items-center gap-1.5">
          <input
            type="number"
            aria-label={`${label} percentage`}
            min={minPct}
            max={maxPct}
            step={stepPct}
            value={valuePct}
            onChange={(e) => {
              const raw = Number(e.target.value);
              if (Number.isFinite(raw)) {
                const clamped = Math.min(maxPct, Math.max(minPct, raw));
                onChange(clamped / 100);
              }
            }}
            className="type-numeric min-h-8 w-16 rounded-md border border-ice bg-surface px-2 py-0.5 text-right text-xs text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          />
          <span className="type-numeric min-w-12 rounded-full border border-card-border bg-linen px-2 py-0.5 text-center text-xs text-ink">
            {displayValue}
          </span>
        </div>
      </div>
      <div className="flex min-h-11 items-center">
        <input
          id={id}
          type="range"
          min={minPct}
          max={maxPct}
          step={stepPct}
          value={valuePct}
          onChange={(e) => onChange(Number(e.target.value) / 100)}
          className="fluxora-slider w-full"
        />
      </div>
      <p className="text-xs text-ink-muted">{helperText}</p>
    </div>
  );
}

export interface SimulatorWorkspaceProps {
  mode: "demo" | "app";
  ideaId?: string;
  userId?: string;
  financeInputs: FinanceInputs | null;
  initialScenarios?: SavedSimulationRecord[];
  categoryId?: BusinessCategoryId | null;
  cityId?: MpCityId | null;
  businessStage?: BusinessStageId | null;
  loadError?: string | null;
}

export function SimulatorWorkspace({
  mode,
  ideaId,
  userId,
  financeInputs,
  initialScenarios = [],
  categoryId = null,
  cityId = null,
  businessStage = null,
  loadError = null,
}: SimulatorWorkspaceProps) {
  const [overrides, setOverrides] = React.useState<Required<ScenarioOverrides>>({
    ...ZERO_SCENARIO_OVERRIDES,
  });
  const [boundsDraft, setBoundsDraft] = React.useState<SimulatorBoundsDraft>(() => {
    if (!financeInputs) {
      return boundsStateToDraft(getDemoBoundsState());
    }
    return boundsStateToDraft(
      mode === "demo" ? getDemoBoundsState() : buildMatchedBounds(financeInputs),
    );
  });
  const [seed, setSeed] = React.useState<number>(DEFAULT_SIMULATION_SEED);
  const [scenarioName, setScenarioName] = React.useState<string>("Base");
  const [savedScenarios, setSavedScenarios] =
    React.useState<SavedSimulationRecord[]>(initialScenarios);
  const [saveState, setSaveState] = React.useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveMessage, setSaveMessage] = React.useState<string | null>(null);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  const parsedBounds = React.useMemo(() => parseBoundsDraft(boundsDraft), [boundsDraft]);
  const simInputs = React.useMemo(() => {
    if (!financeInputs) return null;
    return buildSimulatorInputs(
      financeInputs,
      parsedBounds,
      overrides,
      seed,
      DEFAULT_SIMULATION_RUNS,
    );
  }, [financeInputs, parsedBounds, overrides, seed]);

  // Web Worker hook: 150 ms debounce, latest-id-wins, UI thread never freezes (Decision 26).
  const {
    stats,
    error: workerError,
    running,
    lastDurationMs,
  } = useSimulation(simInputs, seed, SLIDER_DEBOUNCE_MS);

  const errorFields = React.useMemo(() => new Set(workerError?.fields ?? []), [workerError]);
  const categoryName = getCategoryById(categoryId)?.name ?? null;
  const baselineFinance = React.useMemo(() => {
    if (!financeInputs) return null;
    const res = calculateFinance(financeInputs);
    return res.ok ? res.value : null;
  }, [financeInputs]);
  const hasScenarioEdits =
    overrides.priceChangePct !== 0 ||
    overrides.adBudgetChangePct !== 0 ||
    overrides.costChangePct !== 0 ||
    overrides.demandDropPct !== 0;
  const topDriver = stats && stats.tornado.length > 0 ? stats.tornado[0] : null;
  const deltaVsCurrent =
    baselineFinance && stats ? stats.p50Profit - baselineFinance.monthlyProfit : null;

  function handleResetScenario() {
    setOverrides({ ...ZERO_SCENARIO_OVERRIDES });
    setSaveState("idle");
    setSaveMessage(null);
  }

  function handleMatchFinance() {
    if (!financeInputs) return;
    setOverrides({ ...ZERO_SCENARIO_OVERRIDES });
    setBoundsDraft(boundsStateToDraft(buildMatchedBounds(financeInputs)));
    setSaveState("idle");
    setSaveMessage(null);
  }

  function handleResetRange(
    target: "cpcBounds" | "conversionRateBounds" | "returnRateBounds" | "elasticityDist",
  ) {
    if (!financeInputs) return;
    setBoundsDraft((prev) => resetVariableRangeDraft(prev, target, financeInputs));
    setSaveState("idle");
    setSaveMessage(null);
  }

  async function handleSaveScenario() {
    if (mode !== "app" || !ideaId || !userId || !simInputs || !stats) return;
    const trimmedName = scenarioName.trim();
    if (!trimmedName) {
      setSaveState("error");
      setSaveMessage("Enter a scenario name before saving.");
      return;
    }

    setSaveState("saving");
    setSaveMessage(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("simulations")
        .insert({
          idea_id: ideaId,
          user_id: userId,
          name: trimmedName,
          assumptions: {
            inputs: simInputs,
            overrides,
            seed: stats.seed,
          },
          result: stats,
        })
        .select("id, name, assumptions, result, created_at")
        .single();

      if (error || !data) {
        setSaveState("error");
        setSaveMessage("Could not save this scenario. Please retry.");
        return;
      }

      const coerced = coerceSavedSimulation(data);
      if (coerced) {
        setSavedScenarios((prev) => [coerced, ...prev]);
      }
      setSaveState("saved");
      setSaveMessage(`Saved "${trimmedName}" (seed ${stats.seed}).`);
    } catch {
      setSaveState("error");
      setSaveMessage("Could not save this scenario. Please retry.");
    }
  }

  function handleLoadScenario(record: SavedSimulationRecord) {
    const savedOverrides = record.assumptions?.overrides;
    const savedInputs = record.assumptions?.inputs;
    if (savedOverrides) {
      setOverrides({
        priceChangePct: savedOverrides.priceChangePct ?? 0,
        adBudgetChangePct: savedOverrides.adBudgetChangePct ?? 0,
        costChangePct: savedOverrides.costChangePct ?? 0,
        demandDropPct: savedOverrides.demandDropPct ?? 0,
      });
    }
    if (savedInputs) {
      setBoundsDraft(
        boundsStateToDraft({
          cpcBounds: savedInputs.cpcBounds,
          conversionRateBounds: savedInputs.conversionRateBounds,
          returnRateBounds: savedInputs.returnRateBounds,
          elasticityDist: savedInputs.elasticityDist,
        }),
      );
    }
    setSeed(record.seed);
    setScenarioName(record.name);
    setSaveState("idle");
    setSaveMessage(null);
  }

  async function handleDeleteScenario(id: string) {
    if (mode !== "app") return;
    setDeletingId(id);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from("simulations").delete().eq("id", id);
      if (!error) {
        setSavedScenarios((prev) => prev.filter((item) => item.id !== id));
      }
    } finally {
      setDeletingId(null);
    }
  }

  if (!financeInputs) {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="powder">Hero module</Badge>
            <ProvenanceBadge provenance="assumption" />
          </div>
          <h1 className="type-h1 text-ink">Decision Simulator</h1>
          <p className="type-body max-w-2xl text-ink-muted">
            Test price, ad budget, cost, and demand shifts before committing money.
          </p>
        </div>

        {loadError && (
          <Banner variant="danger" title="Could not load inputs">
            {loadError}
          </Banner>
        )}

        <Card variant="warm">
          <CardContent className="flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-card-border bg-surface text-ink">
                <SlidersHorizontal className="size-5" strokeWidth={1.5} aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-1">
                <h2 className="font-display text-lg font-semibold text-ink">
                  Save Finance Planner inputs first
                </h2>
                <p className="type-small text-ink-muted">
                  The Simulator reads baseline price, CPC, conversion rate, and return rate directly
                  from your saved Finance Planner inputs so numbers never drift.
                </p>
              </div>
            </div>
            {ideaId && (
              <Button asChild variant="primary" size="md" className="shrink-0">
                <Link href={`/app/ideas/${ideaId}/finance`}>Go to Finance Planner</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  const hasRangeError = Boolean(
    workerError &&
    (errorFields.has("cpcBounds") ||
      errorFields.has("cpcBounds.min") ||
      errorFields.has("conversionRateBounds") ||
      errorFields.has("returnRateBounds") ||
      errorFields.has("elasticityDist")),
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="powder">Hero module</Badge>
            {categoryName && (
              <Badge variant="neutral" className="tracking-normal normal-case">
                {categoryName}
              </Badge>
            )}
            <ProvenanceBadge provenance="assumption" />
          </div>
          <h1 className="type-h1 text-ink">Decision Simulator</h1>
          <p className="type-body max-w-2xl text-ink-muted">
            Test simple changes to price, demand, costs, and marketing budget to compare your
            current plan against a modified plan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="md" onClick={handleResetScenario}>
            <RotateCcw className="size-4" strokeWidth={1.5} aria-hidden="true" />
            Reset
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={() => {
              document
                .getElementById("sim-compare-card")
                ?.scrollIntoView({ behavior: "smooth", block: "center" });
            }}
          >
            Compare
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={handleMatchFinance}>
            Match Finance
          </Button>
        </div>
      </div>

      {loadError && (
        <Banner variant="danger" title="Partial load error">
          {loadError}
        </Banner>
      )}

      {mode === "demo" && (
        <Banner variant="info" title="Demo mode — simulations are not saved">
          Scenarios run in a background Web Worker in your browser with zero database writes.
        </Banner>
      )}

      {mode === "app" && saveState === "saved" && saveMessage && (
        <Banner variant="info" title="Scenario saved">
          {saveMessage}
        </Banner>
      )}

      {mode === "app" && saveState === "error" && saveMessage && (
        <Banner variant="danger" title="Save failed">
          {saveMessage}
        </Banner>
      )}

      {/* Main workspace grid */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left: Controls & sampled variable bounds */}
        <div className="flex flex-col gap-5 lg:col-span-5">
          {/* Scenario sliders */}
          <Card>
            <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex flex-col gap-1">
                <CardTitle className="font-display text-lg">What-if scenario sliders</CardTitle>
                <CardDescription>
                  Updates in a Web Worker after a {SLIDER_DEBOUNCE_MS} ms debounce so the page stays
                  responsive.
                </CardDescription>
              </div>
              <ProvenanceBadge provenance="assumption" className="self-start sm:self-auto" />
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              <ScenarioSlider
                id="sim-price-slider"
                label="Change Selling Price"
                valuePct={Math.round(overrides.priceChangePct * 100)}
                minPct={-30}
                maxPct={40}
                stepPct={1}
                displayValue={formatSignedPct(overrides.priceChangePct)}
                helperText={`Current price: ${formatInr(financeInputs.sellingPriceP)}`}
                onChange={(v) => {
                  setOverrides((prev) => ({ ...prev, priceChangePct: v }));
                  setSaveState("idle");
                }}
              />
              <ScenarioSlider
                id="sim-ad-slider"
                label="Change Marketing Budget"
                valuePct={Math.round(overrides.adBudgetChangePct * 100)}
                minPct={-100}
                maxPct={100}
                stepPct={5}
                displayValue={formatSignedPct(overrides.adBudgetChangePct)}
                helperText={`Current ad spend: ${formatInr(financeInputs.adSpendA)} / month (−100% = no paid ads)`}
                onChange={(v) => {
                  setOverrides((prev) => ({ ...prev, adBudgetChangePct: v }));
                  setSaveState("idle");
                }}
              />
              <ScenarioSlider
                id="sim-cost-slider"
                label="Change Operating Costs"
                valuePct={Math.round(overrides.costChangePct * 100)}
                minPct={-30}
                maxPct={30}
                stepPct={1}
                displayValue={formatSignedPct(overrides.costChangePct)}
                helperText={`Current unit cost: ${formatInr(financeInputs.unitCostC)} / unit`}
                onChange={(v) => {
                  setOverrides((prev) => ({ ...prev, costChangePct: v }));
                  setSaveState("idle");
                }}
              />
              <ScenarioSlider
                id="sim-demand-drop-slider"
                label="Change Monthly Demand"
                valuePct={-Math.round(overrides.demandDropPct * 100)}
                minPct={-60}
                maxPct={0}
                stepPct={1}
                displayValue={formatSignedPct(-overrides.demandDropPct)}
                helperText="Lower demand multiplies expected orders by (1 − drop)."
                onChange={(v) => {
                  setOverrides((prev) => ({ ...prev, demandDropPct: Math.abs(v) }));
                  setSaveState("idle");
                }}
              />
            </CardContent>
          </Card>

          {/* Sampled variable bounds (min/max only; mode comes from Finance!) */}
          <Card>
            <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex flex-col gap-1">
                <CardTitle className="font-display text-lg">Uncertainty ranges</CardTitle>
                <CardDescription>
                  Finance values serve as the mode (never stored twice). Set only min and max bounds
                  below.
                </CardDescription>
              </div>
              <ProvenanceBadge provenance="assumption" className="self-start sm:self-auto" />
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              {/* CPC bounds */}
              <div className="flex flex-col gap-2 rounded-lg border border-card-border bg-linen/60 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="type-small font-medium text-ink">
                    CPC (₹ / click) · Mode: {formatInr(financeInputs.cpc)}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleResetRange("cpcBounds")}
                  >
                    Reset range
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    id="sim-cpc-min"
                    type="number"
                    step="0.5"
                    label="Min (₹)"
                    value={boundsDraft.cpcMin}
                    onChange={(e) => setBoundsDraft((p) => ({ ...p, cpcMin: e.target.value }))}
                  />
                  <Input
                    id="sim-cpc-max"
                    type="number"
                    step="0.5"
                    label="Max (₹)"
                    value={boundsDraft.cpcMax}
                    onChange={(e) => setBoundsDraft((p) => ({ ...p, cpcMax: e.target.value }))}
                  />
                </div>
              </div>

              {/* Conversion rate bounds */}
              <div className="flex flex-col gap-2 rounded-lg border border-card-border bg-linen/60 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="type-small font-medium text-ink">
                    Conversion rate (%) · Mode:{" "}
                    {Number((financeInputs.conversionRate * 100).toFixed(2))}%
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleResetRange("conversionRateBounds")}
                  >
                    Reset range
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    id="sim-cr-min"
                    type="number"
                    step="0.1"
                    label="Min (%)"
                    value={boundsDraft.crMinPct}
                    onChange={(e) => setBoundsDraft((p) => ({ ...p, crMinPct: e.target.value }))}
                  />
                  <Input
                    id="sim-cr-max"
                    type="number"
                    step="0.1"
                    label="Max (%)"
                    value={boundsDraft.crMaxPct}
                    onChange={(e) => setBoundsDraft((p) => ({ ...p, crMaxPct: e.target.value }))}
                  />
                </div>
              </div>

              {/* Return rate bounds */}
              <div className="flex flex-col gap-2 rounded-lg border border-card-border bg-linen/60 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="type-small font-medium text-ink">
                    Return rate (%) · Mode: {Number((financeInputs.returnRate * 100).toFixed(2))}%
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleResetRange("returnRateBounds")}
                  >
                    Reset range
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    id="sim-rr-min"
                    type="number"
                    step="0.5"
                    label="Min (%)"
                    value={boundsDraft.rrMinPct}
                    onChange={(e) => setBoundsDraft((p) => ({ ...p, rrMinPct: e.target.value }))}
                  />
                  <Input
                    id="sim-rr-max"
                    type="number"
                    step="0.5"
                    label="Max (%)"
                    value={boundsDraft.rrMaxPct}
                    onChange={(e) => setBoundsDraft((p) => ({ ...p, rrMaxPct: e.target.value }))}
                  />
                </div>
              </div>

              {/* Elasticity (Simulator-only) */}
              <div className="flex flex-col gap-2 rounded-lg border border-card-border bg-linen/60 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="type-small font-medium text-ink">
                    Price elasticity (Simulator-only)
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleResetRange("elasticityDist")}
                  >
                    Reset range
                  </Button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <Input
                    id="sim-el-min"
                    type="number"
                    step="0.1"
                    label="Min"
                    value={boundsDraft.elMin}
                    onChange={(e) => setBoundsDraft((p) => ({ ...p, elMin: e.target.value }))}
                  />
                  <Input
                    id="sim-el-mode"
                    type="number"
                    step="0.1"
                    label="Mode"
                    value={boundsDraft.elMode}
                    onChange={(e) => setBoundsDraft((p) => ({ ...p, elMode: e.target.value }))}
                  />
                  <Input
                    id="sim-el-max"
                    type="number"
                    step="0.1"
                    label="Max"
                    value={boundsDraft.elMax}
                    onChange={(e) => setBoundsDraft((p) => ({ ...p, elMax: e.target.value }))}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Save scenario card (authenticated /app only) */}
          {mode === "app" && (
            <Card>
              <CardHeader>
                <CardTitle className="font-display text-lg">Save this scenario</CardTitle>
                <CardDescription>
                  Saves inputs, seed ({seed}), and computed range results to your idea workspace.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <Input
                  id="sim-scenario-name"
                  label="Scenario name"
                  value={scenarioName}
                  onChange={(e) => setScenarioName(e.target.value)}
                  placeholder="e.g. Price +10%"
                />
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  onClick={handleSaveScenario}
                  loading={saveState === "saving"}
                  loadingLabel="Saving…"
                  disabled={!stats || Boolean(workerError) || saveState === "saving"}
                >
                  <Save className="size-4" strokeWidth={1.5} aria-hidden="true" />
                  Save scenario
                </Button>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right: Results, Range Bar, Histogram, Tornado & Saved Scenarios */}
        <div className="flex flex-col gap-5 lg:col-span-7">
          {workerError && (
            <Banner
              variant="danger"
              title="Invalid simulation range or input"
              action={
                hasRangeError ? (
                  <Button type="button" variant="outline" size="sm" onClick={handleMatchFinance}>
                    Reset range
                  </Button>
                ) : undefined
              }
            >
              {workerError.message}
            </Banner>
          )}

          {stats?.viabilityMessage && (
            <Banner variant="danger" title="Viability warning">
              {stats.viabilityMessage}
            </Banner>
          )}

          {stats?.warnings.map((warning) => (
            <Banner key={warning} variant="warning" title="Input warning">
              {warning}
            </Banner>
          ))}

          {!stats && !workerError && (
            <Card>
              <CardContent className="flex items-center gap-3 p-6">
                <Loader2
                  className="size-5 animate-spin text-ink-muted motion-reduce:animate-none"
                  aria-hidden="true"
                />
                <p className="type-small text-ink-muted">Running 5,000 scenarios in worker…</p>
              </CardContent>
            </Card>
          )}

          {stats && (
            <Card className="shadow-md">
              <CardHeader className="flex flex-col gap-2 border-b border-card-border pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="font-display text-lg">Estimated profit range</CardTitle>
                  <CardDescription>
                    Seed {stats.seed} · {stats.runs.toLocaleString("en-IN")} runs
                    {lastDurationMs !== null ? ` · ${lastDurationMs.toFixed(1)} ms` : ""}
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-auto">
                  {running && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                      <Loader2
                        className="size-3.5 animate-spin motion-reduce:animate-none"
                        aria-hidden="true"
                      />
                      Updating…
                    </span>
                  )}
                  <ProvenanceBadge provenance="assumption" />
                </div>
              </CardHeader>

              <CardContent className="flex flex-col gap-6 pt-5">
                {/* Three clear result cards: Worst / Expected / Best */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border border-card-border bg-linen/70 p-3.5">
                    <p className="type-label text-ink-muted">Worst-case estimate (P10)</p>
                    <p className="type-numeric mt-1 text-xl font-bold text-ink">
                      {formatInr(stats.p10Profit)}
                    </p>
                    <p className="text-[11px] text-ink-muted">Downside 10th percentile</p>
                  </div>
                  <div
                    className={cn(
                      "rounded-lg border p-3.5",
                      stats.p50Profit < 0
                        ? "border-danger bg-danger/10"
                        : "border-powder bg-powder/30",
                    )}
                  >
                    <p className="type-label text-ink">Expected outcome (P50)</p>
                    <p
                      data-testid="sim-headline-p50"
                      className="type-numeric mt-1 text-2xl font-bold text-ink"
                    >
                      {formatInr(stats.p50Profit)}
                    </p>
                    <p className="text-[11px] text-ink-muted">
                      {stats.p50Profit < 0 ? "Likely monthly loss" : "Likely monthly profit"}
                    </p>
                  </div>
                  <div className="rounded-lg border border-card-border bg-linen/70 p-3.5">
                    <p className="type-label text-ink-muted">Best-case estimate (P90)</p>
                    <p className="type-numeric mt-1 text-xl font-bold text-ink">
                      {formatInr(stats.p90Profit)}
                    </p>
                    <p className="text-[11px] text-ink-muted">Upside 90th percentile</p>
                  </div>
                </div>

                {/* Probability, break-even, and top assumption driver */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border border-card-border bg-surface p-3">
                    <p className="type-label text-ink-muted">Probability of profit</p>
                    <p
                      data-testid="sim-prob-profit"
                      className="type-numeric mt-1 text-2xl text-ink"
                    >
                      {formatProbabilityPct(stats.probProfitPositive)}
                    </p>
                    <p className="text-xs text-ink-muted">Runs finishing above ₹0</p>
                  </div>
                  <div className="rounded-lg border border-card-border bg-surface p-3">
                    <p className="type-label text-ink-muted">Break-even orders</p>
                    <p data-testid="sim-breakeven" className="type-numeric mt-1 text-2xl text-ink">
                      {stats.breakEvenOrders === null
                        ? "Not viable"
                        : formatOrderCount(stats.breakEvenOrders)}
                    </p>
                    <p className="text-xs text-ink-muted">Orders needed each month</p>
                  </div>
                  <div className="rounded-lg border border-card-border bg-surface p-3">
                    <p className="type-label text-ink-muted">Biggest driver</p>
                    <p className="mt-1 text-sm font-semibold text-ink">
                      {topDriver ? TORNADO_LABELS[topDriver.input] : "Balanced"}
                    </p>
                    <p className="text-xs text-ink-muted">Affects monthly profit most</p>
                  </div>
                </div>

                {/* Simple scenario comparison: Current Plan vs Modified Plan */}
                {baselineFinance && (
                  <div
                    id="sim-compare-card"
                    className="grid grid-cols-1 gap-3 rounded-lg border border-ice bg-linen/50 p-4 sm:grid-cols-3"
                  >
                    <div>
                      <p className="type-label text-ink-muted">Current Plan</p>
                      <p className="type-numeric mt-0.5 text-lg font-semibold text-ink">
                        {formatInr(baselineFinance.monthlyProfit)}
                      </p>
                      <p className="text-[11px] text-ink-muted">Saved Finance baseline</p>
                    </div>
                    <div>
                      <p className="type-label text-ink-muted">Modified Plan (P50)</p>
                      <p className="type-numeric mt-0.5 text-lg font-semibold text-ink">
                        {formatInr(stats.p50Profit)}
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        {hasScenarioEdits ? "With your slider changes" : "No slider edits yet"}
                      </p>
                    </div>
                    <div>
                      <p className="type-label text-ink-muted">Difference</p>
                      <p className="type-numeric mt-0.5 text-lg font-semibold text-ink">
                        {deltaVsCurrent !== null
                          ? `${deltaVsCurrent >= 0 ? "+" : ""}${formatInr(deltaVsCurrent)} / mo`
                          : "—"}
                      </p>
                      <p className="text-[11px] text-ink-muted">Modified minus current</p>
                    </div>
                  </div>
                )}

                <SimulatorRangeBar
                  p10Profit={stats.p10Profit}
                  p50Profit={stats.p50Profit}
                  p90Profit={stats.p90Profit}
                />

                <SimulatorDistributionChart
                  histogram={stats.histogram}
                  p50Profit={stats.p50Profit}
                />

                <SimulatorTornadoChart tornado={stats.tornado} />

                <p className="border-t border-card-border pt-3 text-xs leading-relaxed text-ink-muted">
                  These are estimated profit ranges from your editable assumptions, not guaranteed
                  results. Calculations run locally inside a Web Worker; saved results are snapshots
                  using the recorded seed.
                </p>
              </CardContent>
            </Card>
          )}

          {mode === "app" && (
            <Card>
              <CardHeader>
                <CardTitle className="font-display text-lg">Saved scenarios</CardTitle>
                <CardDescription>
                  Reload any saved scenario with its exact bounds and seed.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {savedScenarios.length === 0 ? (
                  <EmptyState
                    compact
                    data-testid="simulator-saved-empty"
                    icon={<Save className="size-4" strokeWidth={1.5} />}
                    title="No saved simulations yet"
                    reason="No scenarios have been saved for this idea."
                    guidance="Give your current configuration a name above and save it to compare or reload exact bounds and seeds later."
                    action={
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => document.getElementById("sim-scenario-name")?.focus()}
                      >
                        Name &amp; save scenario
                      </Button>
                    }
                  />
                ) : (
                  <ul className="divide-y divide-card-border">
                    {savedScenarios.map((item) => (
                      <li
                        key={item.id}
                        className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-display text-sm font-semibold text-ink">
                            {item.name}
                          </p>
                          <p className="type-numeric text-xs text-ink-muted">
                            P10 {formatInr(item.result.p10Profit)} · P50{" "}
                            {formatInr(item.result.p50Profit)} · P90{" "}
                            {formatInr(item.result.p90Profit)} ·{" "}
                            {formatProbabilityPct(item.result.probProfitPositive)} · seed{" "}
                            {item.seed}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleLoadScenario(item)}
                          >
                            Load
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Delete scenario ${item.name}`}
                            loading={deletingId === item.id}
                            onClick={() => handleDeleteScenario(item.id)}
                          >
                            <Trash2
                              className="size-4 text-danger"
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {stats && (
        <Card className="border-card-border bg-surface">
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="font-display text-lg text-ink">
                Scenario Comparison (Worst / Expected / Best)
              </CardTitle>
              <ProvenanceBadge provenance="assumption" />
            </div>
            <CardDescription>
              Recharts comparison of P10 downside, P50 expected, and P90 upside from your Web Worker
              run.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ScenarioComparisonChart
              data={buildScenarioComparisonData(stats.p10Profit, stats.p50Profit, stats.p90Profit)}
            />
          </CardContent>
        </Card>
      )}

      <ContextualAiPanel
        mode={mode}
        target="module_simulator"
        title="Decision Simulator AI Explanation"
        description="Explains scenario differences, P10/P50/P90 range, and downside risks without guaranteeing profit."
        ideaId={ideaId}
        categoryId={categoryId}
        cityId={cityId}
        businessStage={businessStage}
        contextData={{
          scenario_name: scenarioName,
          saved_scenario_count: savedScenarios.length,
          p10Profit: stats?.p10Profit ?? null,
          p50Profit: stats?.p50Profit ?? null,
          p90Profit: stats?.p90Profit ?? null,
          probProfitPositive: stats?.probProfitPositive ?? null,
          runs: stats?.runs ?? DEFAULT_SIMULATION_RUNS,
          baselineMonthlyProfitInr: baselineFinance?.monthlyProfit ?? null,
          deltaVsCurrentInr: deltaVsCurrent,
          topDriver: topDriver ? TORNADO_LABELS[topDriver.input] : null,
        }}
        demoSummaryLines={
          stats
            ? [
                `P10 downside: ${formatInr(stats.p10Profit)}, P50 likely: ${formatInr(stats.p50Profit)}, P90 upside: ${formatInr(stats.p90Profit)}.`,
                `Simulated probability of profit: ${formatProbabilityPct(stats.probProfitPositive)}.`,
              ]
            : ["Run the simulator above to see scenario ranges."]
        }
      />
    </div>
  );
}

export function SimulatorWorkspaceSkeleton() {
  return (
    <div className="flex flex-col gap-6" role="status" aria-label="Loading Decision Simulator">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-6 w-40 rounded-full" />
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-5 w-full max-w-xl" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-5 lg:col-span-5">
          <Skeleton className="h-80 w-full rounded-lg" />
          <Skeleton className="h-72 w-full rounded-lg" />
        </div>
        <div className="lg:col-span-7">
          <Skeleton className="h-[640px] w-full rounded-lg" />
        </div>
      </div>
      <span className="sr-only">Loading simulator controls and charts…</span>
    </div>
  );
}
