"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Info,
  Loader2,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Store,
} from "lucide-react";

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
import { ApiError, apiRequest } from "@/lib/api";
import {
  BUSINESS_FOUNDATION,
  type BusinessCategoryId,
  type MpCityId,
} from "@/lib/business-foundation";
import { formatInr } from "@/lib/finance";
import {
  buildFiveCityComparison,
  computeLocalBusinessBenchmark,
  type VerifiedSignalInput,
} from "@/lib/local-benchmark";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

interface MarketIntelligenceSignal {
  key: string;
  label: string;
  weight: number;
  status: "live" | "cached" | "assumption" | "unavailable";
  score: number | null;
  source: string;
  geographic_scope?: string | null;
  fetched_at?: string | null;
  note: string;
  local_count?: number | null;
  total_matched_count?: number | null;
  sample_competitors?: string[];
  avg_rating?: number | null;
}

interface MarketIntelligencePayload {
  category_id: BusinessCategoryId;
  category_name: string;
  city_id: MpCityId;
  city_name: string;
  state: string;
  budget_inr: number | null;
  opportunity_score: number | null;
  status_label: string;
  confidence: "high" | "medium" | "low" | "none";
  signal_coverage_pct: number;
  available_signal_count: number;
  insufficient_data_reason: string | null;
  legal_mapping_status: string;
  focus_areas: string[];
  risk_themes: string[];
  data_caveats: string[];
  signals: MarketIntelligenceSignal[];
  disclaimer: string;
  generated_at: string;
}

export interface MarketIntelligencePanelProps {
  mode: "demo" | "app";
  initialCategoryId?: BusinessCategoryId | null;
  initialCityId?: MpCityId | null;
  budgetInr: number;
}

const FOUNDATION = BUSINESS_FOUNDATION;

/**
 * Local Business Intelligence Panel (15 categories x 5 MP cities = 75 deterministic combos).
 * - Never renders "Unavailable" inside normal KPI cards.
 * - Dynamically displays valid benchmark factors + connected external signals only.
 * - Keeps missing-source provenance disclosures inside a compact expandable info panel.
 * - Shows a 5-city comparison grid and never fabricates market size or demand figures.
 */
export function MarketIntelligencePanel({
  mode,
  initialCategoryId = null,
  initialCityId = null,
  budgetInr,
}: MarketIntelligencePanelProps) {
  const [categoryId, setCategoryId] = React.useState<BusinessCategoryId>(
    initialCategoryId ?? "food_restaurants",
  );
  const [cityId, setCityId] = React.useState<MpCityId>(initialCityId ?? "bhopal");
  const [data, setData] = React.useState<MarketIntelligencePayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [retrySeq, setRetrySeq] = React.useState(0);
  const abortRef = React.useRef<AbortController | null>(null);

  React.useEffect(() => {
    const controller = new AbortController();
    abortRef.current = controller;

    const query = new URLSearchParams({
      category_id: categoryId,
      city_id: cityId,
      budget_inr: String(Math.max(1000, Math.round(budgetInr || 200000))),
    });

    void apiRequest<MarketIntelligencePayload>(`/api/v1/radar/intelligence?${query.toString()}`, {
      method: "GET",
      timeoutMs: 12000,
      retries: 1,
      externalSignal: controller.signal,
    })
      .then((payload) => {
        if (!controller.signal.aborted) {
          setData(payload);
        }
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setErrorMsg(
          err instanceof ApiError
            ? err.message
            : "Live market signal lookup is temporarily paused — showing local benchmark below.",
        );
      })
      .finally(() => {
        if (abortRef.current === controller) {
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [budgetInr, categoryId, cityId, retrySeq]);

  const handleFilterChange = (nextCategory: BusinessCategoryId, nextCity: MpCityId) => {
    setCategoryId(nextCategory);
    setCityId(nextCity);
    setLoading(true);
    setErrorMsg(null);
  };

  const handleRefreshLive = async () => {
    if (mode !== "app" || refreshing) return;
    setRefreshing(true);
    setErrorMsg(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const token = session?.access_token;
      if (!token) {
        setErrorMsg("Your session expired. Please sign in again.");
        return;
      }

      const payload = await apiRequest<MarketIntelligencePayload>(
        "/api/v1/radar/intelligence/refresh",
        {
          method: "POST",
          accessToken: token,
          timeoutMs: 22000,
          body: JSON.stringify({
            category_id: categoryId,
            city_id: cityId,
            budget_inr: Math.max(1000, Math.round(budgetInr || 200000)),
          }),
        },
      );
      setData(payload);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : "Could not refresh live market signals right now. Please retry.",
      );
    } finally {
      setRefreshing(false);
    }
  };

  const supplierSignal = data?.signals.find((s) => s.key === "supplier_availability") ?? null;
  const connectedExternalSignals = React.useMemo<MarketIntelligenceSignal[]>(
    () =>
      (data?.signals ?? []).filter(
        (s) =>
          (s.key === "search_interest" || s.key === "competition_gap") &&
          s.status !== "unavailable" &&
          typeof s.score === "number",
      ),
    [data],
  );

  const verifiedForBenchmark = React.useMemo<VerifiedSignalInput[]>(
    () =>
      connectedExternalSignals.map((s) => ({
        key: s.key,
        label: s.label,
        score: s.score ?? 0,
        weight: s.weight,
        source: s.source,
      })),
    [connectedExternalSignals],
  );

  const benchmark = React.useMemo(
    () =>
      computeLocalBusinessBenchmark({
        categoryId,
        cityId,
        budgetInr,
        supplierCoverage:
          supplierSignal && typeof supplierSignal.total_matched_count === "number"
            ? {
                cityLocalCount: supplierSignal.local_count ?? 0,
                totalMatchedCount: supplierSignal.total_matched_count,
              }
            : null,
        verifiedSignals: verifiedForBenchmark,
      }),
    [budgetInr, categoryId, cityId, supplierSignal, verifiedForBenchmark],
  );

  const fiveCityRows = React.useMemo(
    () =>
      buildFiveCityComparison({
        categoryId,
        budgetInr,
        supplierCoverageByCity:
          supplierSignal && typeof supplierSignal.total_matched_count === "number"
            ? {
                [cityId]: {
                  cityLocalCount: supplierSignal.local_count ?? 0,
                  totalMatchedCount: supplierSignal.total_matched_count,
                },
              }
            : undefined,
        verifiedSignalsByCity:
          verifiedForBenchmark.length > 0 ? { [cityId]: verifiedForBenchmark } : undefined,
      }),
    [budgetInr, categoryId, cityId, supplierSignal, verifiedForBenchmark],
  );

  const activeCategoryMeta = FOUNDATION.categories.find((c) => c.id === categoryId);

  return (
    <Card className="border-ice bg-surface" data-testid="market-intelligence-panel">
      <CardHeader className="gap-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="powder" className="tracking-normal normal-case">
                15 Categories × 5 MP Cities
              </Badge>
              <Badge variant="neutral" className="tracking-normal normal-case">
                Setup Suitability · Confidence: {benchmark.confidence}
              </Badge>
            </div>
            <CardTitle className="font-display text-xl text-obsidian">
              Local Business Intelligence
            </CardTitle>
            <CardDescription className="max-w-2xl">
              Deterministic setup suitability benchmark combining budget fit, category unit
              economics, real curated suppliers, and connected market signals — never claiming to
              invent market size or unverified demand.
            </CardDescription>
          </div>

          {mode === "app" && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={refreshing}
              onClick={() => void handleRefreshLive()}
              className="min-h-10 shrink-0 self-start"
              data-testid="intel-refresh-live-btn"
            >
              {refreshing ? (
                <>
                  <Loader2
                    className="size-4 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                  Refreshing live…
                </>
              ) : (
                <>
                  <RefreshCw className="size-4" strokeWidth={1.6} aria-hidden="true" />
                  Refresh live signals
                </>
              )}
            </Button>
          )}
        </div>

        {/* Category (15) & City (5) switchers */}
        <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className="type-label text-ink-muted">Business category</span>
            <select
              aria-label="Market intelligence category"
              value={categoryId}
              onChange={(e) => handleFilterChange(e.target.value as BusinessCategoryId, cityId)}
              className="min-h-11 rounded-lg border border-ice bg-canvas px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-obsidian"
              data-testid="intel-category-select"
            >
              {FOUNDATION.categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="type-label text-ink-muted">Madhya Pradesh city</span>
            <select
              aria-label="Market intelligence city"
              value={cityId}
              onChange={(e) => handleFilterChange(categoryId, e.target.value as MpCityId)}
              className="min-h-11 rounded-lg border border-ice bg-canvas px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-obsidian"
              data-testid="intel-city-select"
            >
              {FOUNDATION.cities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}, {c.state}
                </option>
              ))}
            </select>
          </label>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {errorMsg && (
          <Banner variant="warning" title="Live market signal sync paused">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="type-small text-ink-muted">{errorMsg}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setLoading(true);
                  setErrorMsg(null);
                  setRetrySeq((n) => n + 1);
                }}
              >
                <RefreshCw className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                Retry
              </Button>
            </div>
          </Banner>
        )}

        {/* Local Business Fit Score (0-100) + Key Baseline Feasibility KPIs */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          <div
            className={cn(
              "flex flex-col justify-between gap-2 rounded-xl border p-4 lg:col-span-2",
              benchmark.fitScore >= 65 ? "border-powder bg-powder/15" : "border-ice bg-linen/50",
            )}
            data-testid="local-business-fit-card"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="type-label text-ink-muted">Local Business Fit Score</span>
              <span className="type-numeric text-xs font-medium text-ink-muted">
                Confidence: {benchmark.confidence} · Evidence: {benchmark.dataCoveragePct}%
              </span>
            </div>
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="font-mono-num text-3xl font-bold text-obsidian">
                {benchmark.fitScore}/100
              </span>
              <Badge variant="neutral" className="tracking-normal normal-case">
                {benchmark.budgetFeasible ? "Budget fits baseline" : "Lean budget needed"}
              </Badge>
            </div>
            <p className="text-xs text-ink-muted">
              Measures setup suitability for {benchmark.categoryName} in {benchmark.cityName} — not
              market size or guaranteed demand.
            </p>
          </div>

          <div className="flex flex-col justify-between gap-1.5 rounded-xl border border-ice bg-canvas p-4">
            <span className="type-label text-ink-muted">Baseline Unit Economics</span>
            <p className="font-mono-num text-lg font-bold text-obsidian">
              {formatInr(benchmark.contributionMarginInr)} / unit
            </p>
            <p className="text-xs text-ink-muted">
              Setup: {formatInr(benchmark.startupInvestmentInr)} · Break-even:{" "}
              {benchmark.breakEvenOrders !== null ? `${benchmark.breakEvenOrders} orders` : "—"}
            </p>
            <p className="text-[10px] text-ink-muted">Source: category-finance.ts defaults</p>
          </div>
        </div>

        {/* Dynamic valid factor & connected signal cards — ZERO "Unavailable" KPI cards */}
        {loading && !data ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {[1, 2, 3].map((n) => (
              <Skeleton key={n} className="h-28 w-full rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {benchmark.factors.map((factor) => {
              const matchedExternal = connectedExternalSignals.find((s) => s.key === factor.key);
              const isSupplier = factor.key === "supplier_coverage";
              return (
                <div
                  key={factor.key}
                  className="flex flex-col gap-2 rounded-xl border border-powder bg-canvas p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-obsidian">{factor.label}</span>
                    <span className="type-numeric text-ink-muted">
                      {factor.effectiveWeightPct}% wt
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-lg font-bold text-obsidian">
                      {factor.score}/100
                    </span>
                    <ProvenanceBadge
                      provenance={
                        matchedExternal?.status === "live" || isSupplier
                          ? "live"
                          : matchedExternal?.status === "cached"
                            ? "cached"
                            : "assumption"
                      }
                    />
                  </div>
                  {isSupplier && (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-ink">
                      <Store className="size-3.5 shrink-0" aria-hidden="true" />
                      {benchmark.supplierLocalCount} in {benchmark.cityName} ·{" "}
                      {benchmark.supplierTotalCount} total matched
                    </span>
                  )}
                  {matchedExternal?.key === "competition_gap" &&
                    matchedExternal.sample_competitors &&
                    matchedExternal.sample_competitors.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ink">
                        <MapPin className="size-3 shrink-0" aria-hidden="true" />
                        {matchedExternal.local_count} observed listing(s)
                        {matchedExternal.avg_rating
                          ? ` · avg ★${matchedExternal.avg_rating.toFixed(1)}`
                          : ""}
                      </span>
                    )}
                  <p className="text-[11px] leading-relaxed text-ink-muted">{factor.detail}</p>
                  <p className="mt-auto border-t border-ice pt-1.5 text-[10px] text-ink-muted">
                    {factor.source}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        {/* 5-City Comparison Grid */}
        <div className="flex flex-col gap-2 rounded-xl border border-ice bg-canvas p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-obsidian">
              Five-City Setup Comparison ({benchmark.categoryName})
            </h3>
            <span className="text-[11px] text-ink-muted">Click a city to inspect</span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {fiveCityRows.map((row) => {
              const selected = row.cityId === cityId;
              return (
                <button
                  key={row.cityId}
                  type="button"
                  onClick={() => handleFilterChange(categoryId, row.cityId)}
                  className={cn(
                    "flex cursor-pointer flex-col items-start gap-1 rounded-lg border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-obsidian motion-reduce:transition-none",
                    selected
                      ? "border-obsidian bg-obsidian text-canvas"
                      : "border-ice bg-surface text-ink hover:bg-linen/50",
                  )}
                >
                  <span className="text-xs font-semibold">{row.cityName}</span>
                  <span className="font-mono-num text-lg font-bold">{row.fitScore}/100</span>
                  <span
                    className={cn("text-[10px]", selected ? "text-canvas/80" : "text-ink-muted")}
                  >
                    {row.confidence} conf.
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Positive factors, risks, and recommended next actions */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-ice bg-canvas p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-obsidian">
              <CheckCircle2 className="size-4 text-ink-muted" aria-hidden="true" />
              Opportunities &amp; Focus Areas
            </p>
            <ul className="mt-2 flex flex-col gap-1 text-xs text-ink-muted">
              {(data?.focus_areas ?? activeCategoryMeta?.ai_config.focus_areas ?? []).map(
                (item) => (
                  <li key={item}>• {item}</li>
                ),
              )}
              {benchmark.positiveFactors.slice(0, 2).map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-ice bg-canvas p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-obsidian">
              <AlertCircle className="size-4 text-ink-muted" aria-hidden="true" />
              Risks &amp; Recommended Next Steps
            </p>
            <ul className="mt-2 flex flex-col gap-1 text-xs text-ink-muted">
              {(data?.risk_themes ?? activeCategoryMeta?.ai_config.risk_themes ?? []).map(
                (item) => (
                  <li key={item}>• {item}</li>
                ),
              )}
              {benchmark.recommendedNextActions.slice(0, 2).map((item) => (
                <li key={item}>• Next: {item}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* Compact provenance / missing-evidence tooltip disclosure */}
        <details className="rounded-lg border border-ice bg-linen/35 px-3.5 py-2.5 text-xs text-ink-muted">
          <summary className="flex cursor-pointer items-center gap-1.5 font-medium text-ink">
            <Info className="size-3.5 shrink-0" aria-hidden="true" />
            Data sources &amp; missing evidence ({benchmark.missingEvidence.length})
          </summary>
          <ul className="mt-2 flex flex-col gap-1 pl-5 text-[11px] leading-relaxed">
            {benchmark.missingEvidence.map((item) => (
              <li key={item}>• {item}</li>
            ))}
            <li>
              <ShieldCheck className="mr-1 inline size-3" aria-hidden="true" />
              Missing signals are excluded from weights — never treated as 0.
            </li>
          </ul>
        </details>
      </CardContent>
    </Card>
  );
}
