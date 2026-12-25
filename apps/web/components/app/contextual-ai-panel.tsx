"use client";

import * as React from "react";
import { Loader2, RefreshCw, Sparkles, X } from "lucide-react";

import {
  Badge,
  Banner,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Skeleton,
} from "@/components/ui";
import {
  ApiError,
  STRUCTURED_SECTION_LABELS,
  buildDemoFallbackInsight,
  requestBusinessInsight,
  stableSerialize,
  type AIAnalysisResponse,
  type AnalysisTarget,
  type BusinessStage,
} from "@/lib/ai-types";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export interface ContextualAiPanelProps {
  mode: "demo" | "app";
  target: AnalysisTarget;
  title: string;
  description: string;
  ideaId?: string;
  categoryId?: string | null;
  cityId?: string | null;
  businessStage?: BusinessStage | null;
  contextData: Record<string, unknown>;
  demoSummaryLines: string[];
  className?: string;
}

export function ContextualAiPanel({
  mode,
  target,
  title,
  description,
  ideaId,
  categoryId,
  cityId,
  businessStage,
  contextData,
  demoSummaryLines,
  className,
}: ContextualAiPanelProps) {
  const [result, setResult] = React.useState<AIAnalysisResponse | null>(null);
  const [resultFingerprint, setResultFingerprint] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [errorInfo, setErrorInfo] = React.useState<{ title: string; message: string } | null>(null);
  const abortRef = React.useRef<AbortController | null>(null);
  const currentFingerprint = React.useMemo(
    () =>
      JSON.stringify([
        ideaId ?? "",
        target,
        categoryId ?? "",
        cityId ?? "",
        businessStage ?? "",
        stableSerialize(contextData),
      ]),
    [ideaId, target, categoryId, cityId, businessStage, contextData],
  );
  const isResultStale = Boolean(
    result && resultFingerprint && resultFingerprint !== currentFingerprint,
  );

  React.useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleCancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
  };

  const handleAnalyze = async (forceRefresh = false) => {
    if (loading) return;
    setErrorInfo(null);
    if (mode === "demo") {
      setResult(buildDemoFallbackInsight(target, title, demoSummaryLines));
      setResultFingerprint(currentFingerprint);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const requestedFingerprint = currentFingerprint;
    setLoading(true);

    try {
      const supabase = createSupabaseBrowserClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const token = session?.access_token;
      const userId = session?.user?.id;
      if (!token || !userId) {
        setErrorInfo({
          title: "Session expired",
          message: "Please sign in again to run a live grounded AI explanation.",
        });
        return;
      }

      const payload = await requestBusinessInsight(
        {
          target,
          idea_id: ideaId ?? null,
          category_id: categoryId ?? null,
          city_id: cityId ?? null,
          business_stage: businessStage ?? null,
          context_data: contextData,
        },
        token,
        { userScope: userId, signal: controller.signal, forceRefresh },
      );
      setResult(payload);
      setResultFingerprint(requestedFingerprint);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.kind === "cancelled") {
          return;
        }
        const titleMap: Record<ApiError["kind"], string> = {
          network: "Network / API unreachable",
          timeout: "AI response timed out",
          cancelled: "Cancelled",
          unauthorized: "Authentication required",
          not_found: "Endpoint not found",
          rate_limited: "Rate limit reached",
          validation: "Invalid request data",
          server: "Backend service error",
        };
        setErrorInfo({ title: titleMap[err.kind], message: err.message });
      } else {
        setErrorInfo({
          title: "AI request failed",
          message:
            err instanceof Error
              ? err.message
              : "Could not complete AI explanation. Deterministic outputs remain valid.",
        });
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setLoading(false);
      }
    }
  };

  return (
    <Card className={className} data-testid={`contextual-ai-${target}`}>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles className="size-4 text-ink" strokeWidth={1.5} aria-hidden="true" />
            <CardTitle className="font-display text-lg text-ink">{title}</CardTitle>
            {result ? (
              <Badge
                variant={result.source === "gemini" ? "powder" : "neutral"}
                className="tracking-normal normal-case"
              >
                {result.source === "gemini"
                  ? result.cache_hit
                    ? "Grounded AI (Cached)"
                    : "Grounded AI"
                  : "Fallback"}
              </Badge>
            ) : (
              <Badge variant="neutral" className="tracking-normal normal-case">
                {mode === "demo" ? "Offline preview" : "Contextual"}
              </Badge>
            )}
          </div>
          <CardDescription>{description}</CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {loading && (
            <Button
              type="button"
              variant="outline"
              onClick={handleCancel}
              className="min-h-11 shrink-0"
            >
              <X className="size-4" strokeWidth={1.5} aria-hidden="true" />
              Cancel
            </Button>
          )}
          <Button
            type="button"
            variant={result ? "secondary" : "primary"}
            onClick={() => void handleAnalyze(Boolean(result) && !isResultStale)}
            disabled={loading}
            className="min-h-11 shrink-0"
            data-testid={`ai-run-${target}`}
          >
            {loading ? (
              <>
                <Loader2
                  className="size-4 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
                Analyzing…
              </>
            ) : result ? (
              <>
                <RefreshCw className="size-4" strokeWidth={1.5} aria-hidden="true" />
                Retry explanation
              </>
            ) : (
              <>
                <Sparkles className="size-4" strokeWidth={1.5} aria-hidden="true" />
                {mode === "demo" ? "Preview insight" : "Explain with AI"}
              </>
            )}
          </Button>
        </div>
      </CardHeader>

      {(loading || errorInfo || result) && (
        <CardContent className="flex flex-col gap-4 border-t border-ice pt-4">
          {loading && (
            <div className="flex flex-col gap-3" role="status" aria-busy="true">
              <div className="rounded-lg border border-ice bg-linen/60 p-4 text-xs text-ink-muted">
                <p className="font-semibold text-ink">
                  Instant deterministic summary (while Gemini analyzes…)
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4">
                  {(demoSummaryLines.length > 0
                    ? demoSummaryLines
                    : ["Module calculations remain interactive while AI generates explanations."]
                  ).map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2" aria-hidden="true">
                <Skeleton className="h-20 w-full rounded-lg" />
                <Skeleton className="h-20 w-full rounded-lg" />
                <Skeleton className="h-20 w-full rounded-lg" />
                <Skeleton className="h-20 w-full rounded-lg" />
              </div>
            </div>
          )}

          {errorInfo && (
            <Banner variant="warning" title={errorInfo.title}>
              <p className="type-small text-ink-muted">{errorInfo.message}</p>
            </Banner>
          )}

          {result && !loading && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                <span>{result.label}</span>
                {result.source === "gemini" && (
                  <span className="type-numeric">
                    {result.cache_hit
                      ? "Served from private cache"
                      : `${result.usage.total_tokens} tokens · ${result.usage.latency_ms} ms`}
                  </span>
                )}
              </div>

              {isResultStale && (
                <Banner variant="info" title="Inputs changed since this explanation">
                  <p className="type-small text-ink-muted">
                    Click Refresh explanation to re-analyze your updated module numbers.
                  </p>
                </Banner>
              )}

              {result.rejection_reason && (
                <Banner variant="warning" title="Unverified number blocked">
                  <p className="type-small text-ink-muted">{result.rejection_reason}</p>
                </Banner>
              )}

              {result.missing_fields.length > 0 && (
                <Banner variant="info" title="Add missing details for sharper analysis">
                  <p className="type-small text-ink-muted">
                    Missing fields: {result.missing_fields.join(", ")}. Complete these in the form
                    above and retry.
                  </p>
                </Banner>
              )}

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {STRUCTURED_SECTION_LABELS.map((sec) => {
                  const rawValue = result.structured[sec.key];
                  return (
                    <div
                      key={sec.key}
                      className="flex flex-col gap-1.5 rounded-lg border border-ice bg-linen/50 p-3"
                    >
                      <h3 className="type-label text-ink">{sec.title}</h3>
                      {sec.kind === "text" ? (
                        <p className="type-small text-ink-muted">{String(rawValue)}</p>
                      ) : Array.isArray(rawValue) && rawValue.length > 0 ? (
                        <ul className="list-disc space-y-1 pl-4 text-xs text-ink-muted">
                          {rawValue.map((item, idx) => (
                            <li key={`${sec.key}-${idx}`}>{item}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-xs text-ink-muted">None listed.</p>
                      )}
                    </div>
                  );
                })}
              </div>

              {result.sourced_vs_assumed.length > 0 && (
                <div className="rounded-lg border border-ice bg-surface p-3 text-xs text-ink-muted">
                  <p className="font-semibold text-ink">Sourced vs assumed</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4">
                    {result.sourced_vs_assumed.map((note) => (
                      <li key={note}>{note}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}
