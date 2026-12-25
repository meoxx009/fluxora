"use client";

import * as React from "react";
import { Loader2, RefreshCw, Sparkles } from "lucide-react";

import {
  Badge,
  Banner,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import {
  STRUCTURED_SECTION_LABELS,
  buildDemoFallbackInsight,
  requestBusinessInsight,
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
  const [loading, setLoading] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const handleAnalyze = async () => {
    setErrorMsg(null);
    if (mode === "demo") {
      setResult(buildDemoFallbackInsight(target, title, demoSummaryLines));
      return;
    }

    setLoading(true);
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
      );
      setResult(payload);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "AI explanation is temporarily unavailable. Deterministic outputs remain valid.",
      );
    } finally {
      setLoading(false);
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
                {result.source === "gemini" ? "Grounded AI" : "Fallback"}
              </Badge>
            ) : (
              <Badge variant="neutral" className="tracking-normal normal-case">
                {mode === "demo" ? "Offline preview" : "Contextual"}
              </Badge>
            )}
          </div>
          <CardDescription>{description}</CardDescription>
        </div>

        <Button
          type="button"
          variant={result ? "secondary" : "primary"}
          onClick={() => void handleAnalyze()}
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
      </CardHeader>

      {(errorMsg || result) && (
        <CardContent className="flex flex-col gap-4 border-t border-ice pt-4">
          {errorMsg && (
            <Banner variant="warning" title="AI temporarily unavailable">
              <p className="type-small text-ink-muted">{errorMsg}</p>
            </Banner>
          )}

          {result && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                <span>{result.label}</span>
                {result.source === "gemini" && result.usage.total_tokens > 0 && (
                  <span className="type-numeric">
                    {result.usage.total_tokens} tokens · {result.usage.latency_ms} ms
                  </span>
                )}
              </div>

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
