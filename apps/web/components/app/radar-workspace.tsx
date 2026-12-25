"use client";

import * as React from "react";
import { Loader2, Radar } from "lucide-react";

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
  ProvenanceBadge,
  Skeleton,
} from "@/components/ui";
import { ContextualAiPanel } from "@/components/app/contextual-ai-panel";
import { MarketIntelligencePanel } from "@/components/app/market-intelligence-panel";
import { StageRadarPanel } from "@/components/app/stage-radar-panel";
import { ApiError, apiRequest } from "@/lib/api";
import type { BusinessCategoryId, BusinessStageId, MpCityId } from "@/lib/business-foundation";
import type { SupplierIndexEntry } from "@/lib/stage-radar";
import {
  RADAR_CATEGORIES,
  RADAR_CATEGORY_LABELS,
  RADAR_COMPARABILITY_NOTE,
  inferRadarCategory,
  type RadarCategory,
  type RadarRunResponse,
  type RadarSignalResult,
} from "@/lib/radar-types";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export interface RadarWorkspaceProps {
  mode: "demo" | "app";
  ideaId?: string;
  ideaTitle: string;
  businessType: string;
  city: string;
  budgetInr: number;
  initialCategoryId?: BusinessCategoryId | null;
  initialCityId?: MpCityId | null;
  initialStage?: BusinessStageId | null;
  initialResult: RadarRunResponse | null;
  supplierIndex?: readonly SupplierIndexEntry[];
}

const INR_FORMATTER = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

const SIGNAL_OVERVIEW: ReadonlyArray<{ label: string; weight: string; status: string }> = [
  { label: "Search interest", weight: "25%", status: "SerpApi Google Trends (7-day cache)" },
  { label: "Competition gap", weight: "25%", status: "Unavailable (disabled for now)" },
  { label: "Budget fit", weight: "20%", status: "Curated niches.json vs idea budget" },
  { label: "Supplier availability", weight: "15%", status: "Keyword match on supplier.product" },
  { label: "Price headroom", weight: "10%", status: "Unavailable (no compliant free API)" },
  { label: "Social buzz", weight: "5%", status: "Unavailable (no compliant free API)" },
];

export function RadarWorkspace({
  mode,
  ideaId,
  ideaTitle,
  businessType,
  city,
  budgetInr,
  initialCategoryId = null,
  initialCityId = null,
  initialStage = null,
  initialResult,
  supplierIndex = [],
}: RadarWorkspaceProps) {
  const defaultCategory = React.useMemo(() => inferRadarCategory(businessType), [businessType]);
  const [category, setCategory] = React.useState<RadarCategory>(
    initialResult?.category ?? defaultCategory,
  );
  const [result, setResult] = React.useState<RadarRunResponse | null>(initialResult);
  const [running, setRunning] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const abortRef = React.useRef<AbortController | null>(null);

  React.useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleRunRadar = async () => {
    if (mode !== "app" || !ideaId || running) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setRunning(true);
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

      const data = await apiRequest<RadarRunResponse>("/api/v1/radar", {
        method: "POST",
        accessToken: token,
        timeoutMs: 20000,
        externalSignal: controller.signal,
        body: JSON.stringify({ idea_id: ideaId, category }),
      });
      setResult(data);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.kind === "cancelled") return;
        if (err.kind === "rate_limited") {
          setErrorMsg(
            `Rate limit reached (6 runs/minute).${err.retryAfterSeconds ? ` Try again in ${err.retryAfterSeconds}s.` : " Please wait a moment."}`,
          );
        } else {
          setErrorMsg(err.message);
        }
      } else {
        setErrorMsg("Could not reach the Radar API. Verify the backend server is running.");
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setRunning(false);
      }
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="type-label text-ink-muted">Opportunity Radar</p>
          <Badge variant="neutral" className="tracking-normal normal-case">
            {ideaTitle}
          </Badge>
          {result?.trends_fetched_at && (
            <Badge variant="neutral" className="type-numeric tracking-normal normal-case">
              Trends fetched: {result.trends_fetched_at.slice(0, 10)}
              {result.trends_stale ? " (stale)" : ""}
            </Badge>
          )}
        </div>
        <h1 className="type-h1 text-ink">Opportunity Radar</h1>
        <p className="type-body max-w-2xl text-ink-muted">
          Compare curated niches in one category for <strong>{city}</strong> with a{" "}
          <span className="type-numeric">₹{INR_FORMATTER.format(budgetInr)}</span> budget.
        </p>
      </div>

      <Banner
        variant="info"
        title={RADAR_COMPARABILITY_NOTE}
        data-testid="radar-comparability-note"
      >
        <p className="type-small text-ink-muted">
          Unavailable signals are excluded from the denominator — never scored as 0. No AI model
          invents or modifies scores.
        </p>
      </Banner>

      {errorMsg && (
        <Banner variant="danger" title="Radar run failed">
          <p className="type-small text-ink-muted">{errorMsg}</p>
        </Banner>
      )}

      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-1 flex-col gap-1.5">
            <label htmlFor="radar-category" className="type-small font-medium text-ink">
              Category to compare (max 5 niches in one shared-scale Trends call)
            </label>
            <select
              id="radar-category"
              value={category}
              onChange={(event) => setCategory(event.target.value as RadarCategory)}
              className="min-h-11 w-full max-w-md rounded-md border border-ice bg-surface px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              {RADAR_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {RADAR_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>

          {mode === "app" ? (
            <Button
              type="button"
              onClick={() => void handleRunRadar()}
              disabled={running}
              className="min-h-11 shrink-0"
              data-testid="run-radar-btn"
            >
              {running ? (
                <>
                  <Loader2
                    className="size-4 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                  Running Radar…
                </>
              ) : (
                <>
                  <Radar className="size-4" strokeWidth={1.5} aria-hidden="true" />
                  Run Radar
                </>
              )}
            </Button>
          ) : (
            <Badge variant="neutral" className="self-start tracking-normal normal-case sm:self-end">
              Cache-only demo (never calls paid APIs)
            </Badge>
          )}
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {SIGNAL_OVERVIEW.map((sig) => (
              <div
                key={sig.label}
                className="flex flex-col gap-0.5 rounded-lg border border-ice bg-linen/70 p-3 text-xs"
              >
                <dt className="flex items-center justify-between gap-2 font-medium text-ink">
                  <span>{sig.label}</span>
                  <span className="type-numeric text-ink-muted">{sig.weight}</span>
                </dt>
                <dd className="text-ink-muted">{sig.status}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      {!result || result.niches.length === 0 ? (
        <EmptyState
          data-testid="radar-empty-state"
          icon={<Radar className="size-5" strokeWidth={1.5} />}
          title={
            mode === "demo"
              ? "No cached market signals yet"
              : "No market signals available to score yet"
          }
          reason={
            result?.empty_reason ??
            "No curated niches or verified market signals are loaded yet. FLUXORA never invents demand scores or presents unavailable signals as 0."
          }
          guidance={
            mode === "demo"
              ? "Guest /demo never triggers paid or quota SerpApi requests. Cached real signals appear here once available."
              : "Add curated niches to apps/api/data/niches.json, configure Trends credentials, or use the stage assessment panel above to explore without fabricated metrics."
          }
          action={
            mode === "app" && ideaId ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={running}
                onClick={() => void handleRunRadar()}
              >
                {running ? "Checking signals…" : "Retry market signals"}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="flex flex-col gap-4">
          {!result.score_available && result.score_unavailable_reason && (
            <Banner variant="warning" title="Insufficient common signals to rank niches">
              <p className="type-small text-ink-muted">{result.score_unavailable_reason}</p>
            </Banner>
          )}

          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
            <span>
              Common ranking signals:{" "}
              <strong className="text-ink">
                {result.ranking_signals.length > 0 ? result.ranking_signals.join(", ") : "none"}
              </strong>
            </span>
            <span>·</span>
            <span className="type-numeric">
              Weight coverage:{" "}
              <strong className="text-ink">{result.ranking_weight_coverage_pct}%</strong>
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {result.niches.map((niche) => (
              <Card key={niche.slug} data-testid={`radar-niche-${niche.slug}`}>
                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {niche.rank !== null && (
                        <Badge variant="neutral" className="type-numeric">
                          Rank #{niche.rank}
                        </Badge>
                      )}
                      <Badge variant="neutral" className="tracking-normal normal-case">
                        Confidence: {niche.confidence}
                      </Badge>
                      <span className="text-xs text-ink-muted">
                        Trends keyword: <strong className="text-ink">{niche.trends_keyword}</strong>
                      </span>
                    </div>
                    <CardTitle className="font-display text-xl text-ink">{niche.title}</CardTitle>
                    <CardDescription>{niche.rationale}</CardDescription>
                  </div>

                  <div className="flex shrink-0 flex-col items-start rounded-lg border border-ice bg-cotton px-4 py-2.5 sm:items-end">
                    <span className="type-label text-ink-muted">Opportunity Score</span>
                    <span className="type-numeric font-display text-2xl font-bold text-ink">
                      {niche.opportunity_score !== null ? `${niche.opportunity_score}/100` : "—"}
                    </span>
                    <span className="type-numeric text-xs text-ink-muted">
                      {niche.ranking_weight_coverage_pct}% weight
                    </span>
                  </div>
                </CardHeader>

                <CardContent className="flex flex-col gap-4">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {niche.signals.map((sig) => (
                      <SignalTile key={sig.key} signal={sig} />
                    ))}
                  </div>

                  <div className="grid grid-cols-1 gap-4 border-t border-ice pt-3 md:grid-cols-2">
                    <div className="flex flex-col gap-1.5">
                      <h3 className="type-small font-semibold text-ink">Risks</h3>
                      <ul className="list-disc space-y-1 pl-4 text-xs text-ink-muted">
                        {niche.risks.map((risk) => (
                          <li key={risk}>{risk}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <h3 className="type-small font-semibold text-ink">3 validation steps</h3>
                      <ol className="list-decimal space-y-1 pl-4 text-xs text-ink-muted">
                        {niche.validation_steps.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ol>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      <MarketIntelligencePanel
        mode={mode}
        initialCategoryId={initialCategoryId}
        initialCityId={initialCityId}
        budgetInr={budgetInr}
      />

      <StageRadarPanel
        mode={mode}
        ideaId={ideaId}
        ideaTitle={ideaTitle}
        initialCategoryId={initialCategoryId}
        initialCityId={initialCityId}
        initialStage={initialStage}
        budgetInr={budgetInr}
        supplierIndex={supplierIndex}
      />

      <ContextualAiPanel
        mode={mode}
        target="module_radar"
        title="Opportunity Radar AI Explanation"
        description="Explains why these niches scored well or poorly using only available signal scores."
        ideaId={ideaId}
        categoryId={initialCategoryId}
        cityId={initialCityId}
        businessStage={initialStage}
        contextData={{
          title: ideaTitle,
          business_type: businessType,
          city,
          budget_inr: budgetInr,
          category,
          niche_count: result?.niches.length ?? 0,
          ranking_signals: result?.ranking_signals ?? [],
          niches:
            result?.niches.map((n) => ({
              slug: n.slug,
              title: n.title,
              rank: n.rank,
              opportunity_score: n.opportunity_score,
              confidence: n.confidence,
            })) ?? [],
        }}
        demoSummaryLines={[
          result && result.niches.length > 0
            ? `${result.niches.length} niche(s) evaluated in ${RADAR_CATEGORY_LABELS[category]}.`
            : "No curated niches evaluated yet — Radar never fabricates scores.",
          "Unavailable signals are excluded from ranking rather than scored as 0.",
        ]}
      />
    </div>
  );
}

function SignalTile({ signal }: { signal: RadarSignalResult }) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1.5 rounded-lg border p-3 text-xs",
        signal.status === "unavailable"
          ? "border-ice bg-linen/40"
          : signal.included_in_ranking
            ? "border-powder bg-powder/15"
            : "border-ice bg-cotton/70",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium text-ink">{signal.label}</span>
        <span className="type-numeric text-ink-muted">{signal.weight}%</span>
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="type-numeric text-base font-semibold text-ink">
          {signal.score !== null ? `${signal.score}/100` : "Unavailable"}
        </span>
        {(signal.status === "live" ||
          signal.status === "cached" ||
          signal.status === "assumption") && <ProvenanceBadge provenance={signal.status} />}
      </div>
      {signal.fetched_at && (
        <span className="type-numeric text-[11px] text-ink-muted">
          Fetched: {signal.fetched_at.slice(0, 10)}
          {signal.stale ? " (stale)" : ""}
        </span>
      )}
      <p className="text-[11px] text-ink-muted">{signal.note}</p>
    </div>
  );
}

export function RadarWorkspaceSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading Opportunity Radar">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-10 w-72 max-w-full" />
        <Skeleton className="h-5 w-96 max-w-full" />
      </div>
      <Skeleton className="h-20 w-full rounded-lg" />
      <Skeleton className="h-48 w-full rounded-lg" />
      <Skeleton className="h-40 w-full rounded-lg" />
    </div>
  );
}
