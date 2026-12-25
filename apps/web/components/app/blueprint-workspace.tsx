"use client";

import * as React from "react";
import Link from "next/link";
import { Download, Loader2, Sparkles } from "lucide-react";

import {
  Badge,
  Banner,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  Skeleton,
} from "@/components/ui";
import { ContextualAiPanel } from "@/components/app/contextual-ai-panel";
import { ApiError, apiFetchRaw, apiRequest } from "@/lib/api";
import {
  formatBlueprintInr,
  formatBlueprintWholePct,
  type BlueprintExplanation,
  type BlueprintPreviewData,
} from "@/lib/blueprint-types";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export interface BlueprintWorkspaceProps {
  mode: "demo" | "app";
  data: BlueprintPreviewData;
}

export function BlueprintWorkspace({ mode, data }: BlueprintWorkspaceProps) {
  const [explanation, setExplanation] = React.useState<BlueprintExplanation | null>(null);
  const [explaining, setExplaining] = React.useState(false);
  const [exportOpen, setExportOpen] = React.useState(false);
  const [includeAi, setIncludeAi] = React.useState(true);
  const [exporting, setExporting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const explainAbortRef = React.useRef<AbortController | null>(null);
  const exportAbortRef = React.useRef<AbortController | null>(null);

  React.useEffect(() => {
    return () => {
      explainAbortRef.current?.abort();
      exportAbortRef.current?.abort();
    };
  }, []);

  const getToken = async (): Promise<string | null> => {
    const supabase = createSupabaseBrowserClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return session?.access_token ?? null;
  };

  const handleExplain = async () => {
    if (mode !== "app" || explaining) return;
    explainAbortRef.current?.abort();
    const controller = new AbortController();
    explainAbortRef.current = controller;
    setExplaining(true);
    setErrorMsg(null);
    try {
      const token = await getToken();
      if (!token) {
        setErrorMsg("Your session expired. Please sign in again.");
        return;
      }
      const payload = await apiRequest<BlueprintExplanation>("/api/v1/blueprint/explain", {
        method: "POST",
        accessToken: token,
        timeoutMs: 18000,
        retries: 1,
        retryDelayMs: 400,
        externalSignal: controller.signal,
        body: JSON.stringify({ idea_id: data.idea.id }),
      });
      setExplanation(payload);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.kind === "cancelled") return;
        setErrorMsg(
          err.kind === "rate_limited"
            ? `AI summary rate limit reached (10/min).${err.retryAfterSeconds ? ` Retry in ${err.retryAfterSeconds}s.` : " Please wait a moment."}`
            : err.message,
        );
      } else {
        setErrorMsg("Could not reach the Blueprint API. Verify the backend server is running.");
      }
    } finally {
      if (explainAbortRef.current === controller) {
        explainAbortRef.current = null;
        setExplaining(false);
      }
    }
  };

  const handleExportPdf = async () => {
    if (mode !== "app" || exporting) return;
    exportAbortRef.current?.abort();
    const controller = new AbortController();
    exportAbortRef.current = controller;
    setExporting(true);
    setErrorMsg(null);
    try {
      const token = await getToken();
      if (!token) {
        setErrorMsg("Your session expired. Please sign in again.");
        return;
      }
      const res = await apiFetchRaw("/api/v1/blueprint/pdf", {
        method: "POST",
        accessToken: token,
        timeoutMs: 25000,
        externalSignal: controller.signal,
        body: JSON.stringify({
          idea_id: data.idea.id,
          confirmed: true,
          include_ai_summary: includeAi,
        }),
      });

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      const slug = data.idea.title
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      link.download = `fluxora-blueprint-${slug || "idea"}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setExportOpen(false);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.kind === "cancelled") return;
        setErrorMsg(
          err.kind === "rate_limited"
            ? `PDF export rate limit reached (6/min).${err.retryAfterSeconds ? ` Retry in ${err.retryAfterSeconds}s.` : " Please wait a moment."}`
            : err.message,
        );
      } else {
        setErrorMsg("Could not reach the Blueprint API. Verify the backend server is running.");
      }
    } finally {
      if (exportAbortRef.current === controller) {
        exportAbortRef.current = null;
        setExporting(false);
      }
    }
  };

  const finOut = data.finance.outputs ?? {};
  const simRes = data.simulation.latest?.result ?? {};

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <p className="type-label text-ink-muted">Business Blueprint</p>
            <Badge variant="neutral" className="tracking-normal normal-case">
              {data.idea.title}
            </Badge>
          </div>
          <h1 className="type-h1 text-ink">Business Blueprint</h1>
          <p className="type-body max-w-2xl text-ink-muted">
            Built strictly from saved module results — zero backend recomputation. Missing modules
            are shown honestly as &ldquo;Not done yet&rdquo;.
          </p>
        </div>

        {mode === "app" ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => void handleExplain()}
              disabled={explaining}
              className="min-h-11"
              data-testid="blueprint-explain-btn"
            >
              {explaining ? (
                <>
                  <Loader2
                    className="size-4 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                  Summarizing…
                </>
              ) : (
                <>
                  <Sparkles className="size-4" strokeWidth={1.5} aria-hidden="true" />
                  Generate summary
                </>
              )}
            </Button>
            <Button
              type="button"
              onClick={() => setExportOpen(true)}
              className="min-h-11"
              data-testid="blueprint-export-btn"
            >
              <Download className="size-4" strokeWidth={1.5} aria-hidden="true" />
              Export PDF
            </Button>
          </div>
        ) : (
          <Button asChild className="min-h-11 self-start sm:self-end">
            <Link href="/signup">Sign up to export PDF</Link>
          </Button>
        )}
      </div>

      {data.simulation.out_of_date && (
        <Banner
          variant="warning"
          title="Simulation is out of date"
          data-testid="blueprint-sim-stale-banner"
        >
          <p className="type-small text-ink-muted">
            Finance inputs were updated after the latest saved simulation. Re-run and save a new
            scenario in Decision Simulator before sharing your PDF.
          </p>
        </Banner>
      )}

      {errorMsg && (
        <Banner variant="danger" title="Blueprint action failed">
          <p className="type-small text-ink-muted">{errorMsg}</p>
        </Banner>
      )}

      {explanation && (
        <Card className="border-ice bg-cotton/70" data-testid="blueprint-explanation-card">
          <CardHeader className="gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="neutral" className="tracking-normal normal-case">
                {explanation.label}
              </Badge>
            </div>
            <CardTitle className="font-display text-lg">Plain-language summary</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <p className="type-small whitespace-pre-line text-ink">{explanation.text}</p>
            {explanation.rejection_reason && (
              <p className="text-xs text-ink-muted">{explanation.rejection_reason}</p>
            )}
          </CardContent>
        </Card>
      )}

      {!data.finance.done &&
        !data.simulation.done &&
        !data.radar.done &&
        !data.legal.done &&
        !data.suppliers.done && (
          <EmptyState
            data-testid="blueprint-empty-state"
            icon={<Download className="size-5" strokeWidth={1.5} />}
            title="No Blueprint available yet"
            reason="None of the five planning modules have saved results for this business yet. FLUXORA builds Blueprints strictly from saved records — never guessed or placeholder metrics."
            guidance="Save your numbers in Finance Planner first, then run Simulator, Radar, Legal, or Suppliers to build your exportable summary."
            action={
              <Button asChild size="sm">
                <Link
                  href={mode === "app" ? `/app/ideas/${data.idea.id}/finance` : "/demo/finance"}
                >
                  Open Finance Planner
                </Link>
              </Button>
            }
          />
        )}

      {/* 1. Idea */}
      <Card>
        <CardHeader>
          <CardTitle className="font-display text-xl">1. Idea summary</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-xs text-ink-muted">Name</dt>
              <dd className="font-medium text-ink">{data.idea.title}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Category</dt>
              <dd className="font-medium text-ink">{data.idea.business_type}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">City</dt>
              <dd className="font-medium text-ink">{data.idea.city}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Initial budget</dt>
              <dd className="type-numeric font-medium text-ink">
                {formatBlueprintInr(data.idea.budget_inr)}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {/* 2. Finance */}
      <Card>
        <CardHeader className="gap-1">
          <CardTitle className="font-display text-xl">2. Finance Planner</CardTitle>
          <CardDescription>
            {data.finance.done
              ? `Saved ${data.finance.updated_at?.slice(0, 10) ?? ""}`
              : "Not done yet"}
          </CardDescription>
        </CardHeader>
        {data.finance.done && (
          <CardContent>
            <dl className="grid grid-cols-2 gap-3 text-sm lg:grid-cols-4">
              <div>
                <dt className="text-xs text-ink-muted">Contribution margin</dt>
                <dd className="type-numeric font-medium text-ink">
                  {formatBlueprintInr(finOut.contributionMargin)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Monthly profit</dt>
                <dd className="type-numeric font-medium text-ink">
                  {formatBlueprintInr(finOut.monthlyProfit)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Break-even orders</dt>
                <dd className="type-numeric font-medium text-ink">
                  {typeof finOut.breakEvenOrders === "number"
                    ? finOut.breakEvenOrders
                    : "Not viable"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Initial investment (I)</dt>
                <dd className="type-numeric font-medium text-ink">
                  {formatBlueprintInr(finOut.initialInvestmentI)}
                </dd>
              </div>
            </dl>
          </CardContent>
        )}
      </Card>

      {/* 3. Simulator */}
      <Card>
        <CardHeader className="gap-1">
          <CardTitle className="font-display text-xl">3. Decision Simulator</CardTitle>
          <CardDescription>
            {data.simulation.done && data.simulation.latest
              ? `Latest saved scenario: "${data.simulation.latest.name}" (${data.simulation.latest.created_at?.slice(0, 10) ?? ""})`
              : "Not done yet"}
          </CardDescription>
        </CardHeader>
        {data.simulation.done && (
          <CardContent>
            <dl className="grid grid-cols-2 gap-3 text-sm lg:grid-cols-4">
              <div>
                <dt className="text-xs text-ink-muted">Worst* (P10)</dt>
                <dd className="type-numeric font-medium text-ink">
                  {formatBlueprintInr(simRes.p10Profit)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Likely (P50)</dt>
                <dd className="type-numeric font-medium text-ink">
                  {formatBlueprintInr(simRes.p50Profit)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Best* (P90)</dt>
                <dd className="type-numeric font-medium text-ink">
                  {formatBlueprintInr(simRes.p90Profit)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Chance of profit</dt>
                <dd className="type-numeric font-medium text-ink">
                  {formatBlueprintWholePct(simRes.probProfitPositive)}
                </dd>
              </div>
            </dl>
            <p className="mt-2 text-xs text-ink-muted">
              *Worst/Best = 10th/90th percentile estimates, not absolute extremes.
            </p>
          </CardContent>
        )}
      </Card>

      {/* 4. Radar */}
      <Card>
        <CardHeader className="gap-1">
          <CardTitle className="font-display text-xl">4. Opportunity Radar</CardTitle>
          <CardDescription>
            {data.radar.done
              ? `Saved ${data.radar.created_at?.slice(0, 10) ?? ""} · Category: ${data.radar.results?.category ?? "—"}`
              : "Not done yet"}
          </CardDescription>
        </CardHeader>
      </Card>

      {/* 5. Legal */}
      <Card>
        <CardHeader className="gap-1">
          <CardTitle className="font-display text-xl">5. Legal &amp; Compliance status</CardTitle>
          <CardDescription>
            {data.legal.done
              ? `Ticks: ${data.legal.rules_done}/${data.legal.rules_total} · Conditions answered: ${data.legal.conditions_answered}`
              : (data.legal.note ?? "Not done yet")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-ink-muted">
            Guidance, not legal advice. Confirm with a CA or lawyer.
          </p>
        </CardContent>
      </Card>

      {/* 6. Suppliers */}
      <Card>
        <CardHeader className="gap-1">
          <CardTitle className="font-display text-xl">6. Shortlisted Suppliers</CardTitle>
          <CardDescription>
            {data.suppliers.done
              ? `${data.suppliers.shortlisted_count} supplier(s) shortlisted`
              : (data.suppliers.note ?? "Not done yet")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-ink-muted">
            Curated from public sources. Not a quality guarantee.
          </p>
        </CardContent>
      </Card>

      {/* Explicit human-approval confirmation dialog for PDF export */}
      <Dialog open={exportOpen} onOpenChange={setExportOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Blueprint PDF export</DialogTitle>
            <DialogDescription>
              This exports a frozen PDF from your currently saved workspace results for{" "}
              <strong>{data.idea.title}</strong>. Missing modules are marked &ldquo;Not done
              yet&rdquo;.
            </DialogDescription>
          </DialogHeader>
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-ink">
            <input
              type="checkbox"
              checked={includeAi}
              onChange={(event) => setIncludeAi(event.target.checked)}
              className="size-4 accent-ink"
            />
            Include plain-language summary (falls back to template if AI is unavailable or rejected)
          </label>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="secondary" disabled={exporting}>
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="button"
              onClick={() => void handleExportPdf()}
              disabled={exporting}
              data-testid="blueprint-confirm-export-btn"
            >
              {exporting ? (
                <>
                  <Loader2
                    className="size-4 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                  Generating PDF…
                </>
              ) : (
                "Confirm & download PDF"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ContextualAiPanel
        mode={mode}
        target="module_blueprint"
        title="Structured Blueprint AI Report"
        description="Generates an 8-section grounded executive report across all saved modules."
        ideaId={data.idea.id}
        contextData={{
          title: data.idea.title,
          business_type: data.idea.business_type,
          city: data.idea.city,
          budget_inr: data.idea.budget_inr,
          finance_done: data.finance.done,
          simulation_done: data.simulation.done,
          simulation_out_of_date: data.simulation.out_of_date,
          radar_done: data.radar.done,
          legal_done: data.legal.done,
          suppliers_done: data.suppliers.done,
        }}
        demoSummaryLines={[
          `Workspace "${data.idea.title}" (${data.idea.business_type} in ${data.idea.city}).`,
          `Budget: ${formatBlueprintInr(data.idea.budget_inr)}.`,
          "Sign in to run a grounded 8-section Gemini report on your saved modules.",
        ]}
      />
    </div>
  );
}

export function BlueprintWorkspaceSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading Business Blueprint">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-10 w-80 max-w-full" />
        <Skeleton className="h-5 w-96 max-w-full" />
      </div>
      <Skeleton className="h-32 w-full rounded-lg" />
      <Skeleton className="h-32 w-full rounded-lg" />
      <Skeleton className="h-32 w-full rounded-lg" />
    </div>
  );
}
