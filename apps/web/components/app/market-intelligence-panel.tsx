"use client";

import * as React from "react";
import { AlertCircle, Loader2, MapPin, RefreshCw, ShieldCheck, Store } from "lucide-react";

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
  market_size: {
    status: string;
    message: string;
    note: string;
  };
  radar_keywords: string[];
  supplier_keywords: string[];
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

function scoreBandLabel(score: number): string {
  if (score >= 75) return "Strong";
  if (score >= 55) return "Moderate";
  if (score >= 35) return "Cautious";
  return "Weak";
}

/**
 * Evidence-based 15-category x 5-city Market Intelligence panel.
 * - Reads cached real signals via GET /api/v1/radar/intelligence (zero quota burn on GET).
 * - Authenticated users may trigger POST /api/v1/radar/intelligence/refresh for live Trends + Maps.
 * - Never fabricates TAM/SAM/SOM, competitor counts, or scores when evidence is insufficient.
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
            : "Market intelligence is temporarily unavailable. Please retry.",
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
                Cached Zero-Waste Signals
              </Badge>
            </div>
            <CardTitle className="font-display text-xl text-obsidian">
              Market Intelligence Engine
            </CardTitle>
            <CardDescription className="max-w-2xl">
              Transparent evidence-based view combining real curated suppliers, cached Google Trends
              (India-level), and cached Google Maps local listings. Missing signals are never scored
              as zero.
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
          <Banner variant="warning" title="Market signal lookup issue">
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

        {loading ? (
          <div className="flex flex-col gap-3" aria-busy="true">
            <Skeleton className="h-24 w-full rounded-xl" />
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <Skeleton key={n} className="h-28 w-full rounded-xl" />
              ))}
            </div>
          </div>
        ) : data ? (
          <>
            {/* Overall score or honest insufficient-data banner */}
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
              <div
                className={cn(
                  "flex flex-col justify-between gap-2 rounded-xl border p-4 lg:col-span-2",
                  data.opportunity_score !== null
                    ? "border-powder bg-powder/15"
                    : "border-ice bg-linen/50",
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="type-label text-ink-muted">Overall Market Opportunity</span>
                  <span className="type-numeric text-xs font-medium text-ink-muted">
                    Coverage: {data.signal_coverage_pct}% · Confidence: {data.confidence}
                  </span>
                </div>
                {data.opportunity_score !== null ? (
                  <div className="flex flex-wrap items-baseline gap-3">
                    <span className="font-mono-num text-3xl font-bold text-obsidian">
                      {data.opportunity_score}/100
                    </span>
                    <Badge variant="neutral" className="tracking-normal normal-case">
                      {scoreBandLabel(data.opportunity_score)}
                    </Badge>
                    <span className="text-xs text-ink-muted">{data.status_label}</span>
                  </div>
                ) : (
                  <div className="flex flex-col gap-1">
                    <p className="font-display text-lg font-semibold text-obsidian">
                      Insufficient verified market data to generate a reliable opportunity score.
                    </p>
                    <p className="text-xs text-ink-muted">
                      {data.insufficient_data_reason ??
                        "Refresh live signals when signed in to fetch Trends and Google Maps competition data."}
                    </p>
                  </div>
                )}
              </div>

              {/* Honest TAM / SAM / SOM card */}
              <div className="flex flex-col gap-1.5 rounded-xl border border-dashed border-ice bg-canvas p-4">
                <span className="type-label text-ink-muted">Market Size (TAM / SAM / SOM)</span>
                <p className="text-sm font-semibold text-obsidian">{data.market_size.message}</p>
                <p className="text-xs leading-relaxed text-ink-muted">{data.market_size.note}</p>
              </div>
            </div>

            {/* Signal breakdown grid */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {data.signals.map((sig) => (
                <div
                  key={sig.key}
                  className={cn(
                    "flex flex-col gap-2 rounded-xl border p-3.5 text-xs",
                    sig.status === "unavailable"
                      ? "border-ice bg-linen/35"
                      : sig.score !== null
                        ? "border-powder bg-canvas"
                        : "border-ice bg-cotton/40",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-obsidian">{sig.label}</span>
                    <span className="type-numeric text-ink-muted">{sig.weight}%</span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-lg font-bold text-obsidian">
                      {sig.score !== null ? `${sig.score}/100` : "Unavailable"}
                    </span>
                    {(sig.status === "live" ||
                      sig.status === "cached" ||
                      sig.status === "assumption") && <ProvenanceBadge provenance={sig.status} />}
                  </div>

                  {sig.key === "supplier_availability" &&
                    typeof sig.total_matched_count === "number" && (
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink">
                        <Store className="size-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {sig.local_count ?? 0} in {data.city_name} · {sig.total_matched_count}{" "}
                          total matched
                        </span>
                      </div>
                    )}

                  {sig.key === "competition_gap" &&
                    sig.sample_competitors &&
                    sig.sample_competitors.length > 0 && (
                      <div className="flex flex-col gap-0.5 text-[11px] text-ink">
                        <span className="inline-flex items-center gap-1 font-medium">
                          <MapPin className="size-3 shrink-0" aria-hidden="true" />
                          {sig.local_count} observed listing(s)
                          {sig.avg_rating ? ` · avg ★${sig.avg_rating.toFixed(1)}` : ""}
                        </span>
                        <span className="line-clamp-1 text-ink-muted">
                          e.g. {sig.sample_competitors.slice(0, 3).join(", ")}
                        </span>
                      </div>
                    )}

                  <p className="text-[11px] leading-relaxed text-ink-muted">{sig.note}</p>
                  <p className="mt-auto border-t border-ice pt-1.5 text-[10px] text-ink-muted">
                    Source: {sig.source}
                    {sig.fetched_at ? ` · ${sig.fetched_at.slice(0, 10)}` : ""}
                  </p>
                </div>
              ))}
            </div>

            {/* Category focus areas & risk themes */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-xl border border-ice bg-canvas p-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-obsidian">
                  <ShieldCheck className="size-4 text-ink-muted" aria-hidden="true" />
                  Key Focus Areas ({data.category_name})
                </p>
                <ul className="mt-2 flex flex-col gap-1 text-xs text-ink-muted">
                  {data.focus_areas.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-ice bg-canvas p-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-obsidian">
                  <AlertCircle className="size-4 text-ink-muted" aria-hidden="true" />
                  Market Risk Themes
                </p>
                <ul className="mt-2 flex flex-col gap-1 text-xs text-ink-muted">
                  {data.risk_themes.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              </div>
            </div>

            <p className="text-[11px] text-ink-muted">{data.disclaimer}</p>
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}
