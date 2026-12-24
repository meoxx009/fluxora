"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, RotateCcw } from "lucide-react";

import { CountUp, Reveal } from "@/components/motion";
import { useHydratedReducedMotion } from "@/components/motion/use-hydrated-reduced-motion";
import { Button, Card, CardContent, CardHeader, ProvenanceBadge } from "@/components/ui";
import { DEMO_NUMERIC_INPUTS } from "@/content/demo";
import { formatInr } from "@/lib/finance";
import { getDemoFinanceInputs } from "@/lib/finance-form";
import { runSimulation } from "@/lib/simulator";
import { buildSimulatorInputs, getDemoBoundsState } from "@/lib/simulator-form";

const BASE_FINANCE = getDemoFinanceInputs();
const BASE_BOUNDS = getDemoBoundsState();

export function SimulatorPreviewSection() {
  const prefersReduced = useHydratedReducedMotion();
  const [priceDeltaPct, setPriceDeltaPct] = React.useState(0);
  const [unitCostDeltaPct, setUnitCostDeltaPct] = React.useState(0);
  const [adBudgetDeltaPct, setAdBudgetDeltaPct] = React.useState(0);
  const [demandDropPct, setDemandDropPct] = React.useState(0);

  const simResult = React.useMemo(() => {
    const inputs = buildSimulatorInputs(
      BASE_FINANCE,
      BASE_BOUNDS,
      {
        priceChangePct: priceDeltaPct / 100,
        adBudgetChangePct: adBudgetDeltaPct / 100,
        costChangePct: unitCostDeltaPct / 100,
        demandDropPct: demandDropPct / 100,
      },
      DEMO_NUMERIC_INPUTS.seed,
      2000,
    );
    return { inputs, result: runSimulation(inputs) };
  }, [priceDeltaPct, adBudgetDeltaPct, unitCostDeltaPct, demandDropPct]);

  const out = simResult.result.ok ? simResult.result.value : null;
  const p10 = out ? Math.round(out.p10Profit) : 0;
  const p50 = out ? Math.round(out.p50Profit) : 0;
  const p90 = out ? Math.round(out.p90Profit) : 0;
  const probPct = out ? Math.round(out.probProfitPositive * 100) : 0;
  const breakEven = out?.breakEvenOrders ?? null;
  const span = Math.max(1, p90 - p10);
  const markerPct = Math.min(100, Math.max(0, ((p50 - p10) / span) * 100));

  const resetAll = () => {
    setPriceDeltaPct(0);
    setUnitCostDeltaPct(0);
    setAdBudgetDeltaPct(0);
    setDemandDropPct(0);
  };

  return (
    <section
      id="simulator-preview"
      aria-labelledby="sim-preview-heading"
      className="scroll-mt-24 border-t border-ice bg-canvas py-16 md:py-24"
    >
      <div className="container-marketing flex flex-col gap-10">
        <Reveal className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="flex max-w-2xl flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <p className="type-label text-ink-muted">Interactive preview</p>
              <ProvenanceBadge provenance="sample" />
            </div>
            <h2 id="sim-preview-heading" className="type-h2 text-obsidian">
              Move a slider — see the range shift instantly
            </h2>
            <p className="type-body text-ink-muted">
              Powered directly by FLUXORA&apos;s real browser engine (Jaipur perfume sample inputs,
              2,000 live preview runs, seed {DEMO_NUMERIC_INPUTS.seed}).
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={resetAll} className="w-fit shrink-0">
            <RotateCcw className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            Reset sliders
          </Button>
        </Reveal>

        <Reveal delay={0.08}>
          <Card className="overflow-hidden rounded-2xl border-card-border-strong bg-canvas shadow-md">
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Sliders column */}
              <div className="flex flex-col gap-6 border-b border-ice p-6 sm:p-8 lg:col-span-5 lg:border-r lg:border-b-0">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between text-sm">
                    <label htmlFor="preview-price" className="font-medium text-obsidian">
                      Selling price
                    </label>
                    <span className="type-numeric text-xs text-ink">
                      {formatInr(Math.round(simResult.inputs.sellingPriceP))} (
                      {priceDeltaPct >= 0 ? "+" : ""}
                      {priceDeltaPct}%)
                    </span>
                  </div>
                  <input
                    id="preview-price"
                    type="range"
                    min={-30}
                    max={40}
                    step={5}
                    value={priceDeltaPct}
                    onChange={(e) => setPriceDeltaPct(Number(e.target.value))}
                    className="fluxora-slider w-full"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between text-sm">
                    <label htmlFor="preview-cost" className="font-medium text-obsidian">
                      Landed unit cost
                    </label>
                    <span className="type-numeric text-xs text-ink">
                      {formatInr(Math.round(simResult.inputs.unitCostC))} (
                      {unitCostDeltaPct >= 0 ? "+" : ""}
                      {unitCostDeltaPct}%)
                    </span>
                  </div>
                  <input
                    id="preview-cost"
                    type="range"
                    min={-30}
                    max={40}
                    step={5}
                    value={unitCostDeltaPct}
                    onChange={(e) => setUnitCostDeltaPct(Number(e.target.value))}
                    className="fluxora-slider w-full"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between text-sm">
                    <label htmlFor="preview-ads" className="font-medium text-obsidian">
                      Advertising budget
                    </label>
                    <span className="type-numeric text-xs text-ink">
                      {formatInr(Math.round(simResult.inputs.adSpendA))} (
                      {adBudgetDeltaPct >= 0 ? "+" : ""}
                      {adBudgetDeltaPct}%)
                    </span>
                  </div>
                  <input
                    id="preview-ads"
                    type="range"
                    min={-100}
                    max={100}
                    step={25}
                    value={adBudgetDeltaPct}
                    onChange={(e) => setAdBudgetDeltaPct(Number(e.target.value))}
                    className="fluxora-slider w-full"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between text-sm">
                    <label htmlFor="preview-demand" className="font-medium text-obsidian">
                      Demand drop
                    </label>
                    <span className="type-numeric text-xs text-ink">−{demandDropPct}%</span>
                  </div>
                  <input
                    id="preview-demand"
                    type="range"
                    min={0}
                    max={50}
                    step={5}
                    value={demandDropPct}
                    onChange={(e) => setDemandDropPct(Number(e.target.value))}
                    className="fluxora-slider w-full"
                  />
                </div>
              </div>

              {/* Output visualization column */}
              <div className="flex flex-col justify-between gap-6 p-6 sm:p-8 lg:col-span-7">
                <CardHeader className="p-0">
                  <p className="type-label text-ink-muted">Estimated monthly profit range</p>
                  {simResult.result.ok ? (
                    <div className="mt-1 flex flex-wrap items-baseline gap-4">
                      <CountUp
                        value={p50}
                        prefix="₹"
                        format="inr"
                        className="type-numeric font-display text-4xl font-bold text-obsidian sm:text-5xl"
                      />
                      <span className="type-small text-ink-muted">Likely (P50)</span>
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-ink">
                      {simResult.result.errors.map((err) => err.message).join(" ")}
                    </p>
                  )}
                </CardHeader>

                <CardContent className="flex flex-col gap-5 p-0">
                  <div className="flex flex-col gap-2">
                    <div
                      className="relative flex h-5 w-full items-center overflow-hidden rounded-full border border-ice bg-surface-subtle"
                      role="img"
                      aria-label={`Interactive profit range bar from ${formatInr(p10)} P10 to ${formatInr(p90)} P90 with ${formatInr(p50)} P50`}
                    >
                      <motion.div
                        className="h-full bg-taupe/75"
                        animate={{ width: `${markerPct}%` }}
                        transition={{ duration: prefersReduced ? 0.01 : 0.25 }}
                      />
                      <motion.div
                        className="h-full bg-powder"
                        animate={{ width: `${100 - markerPct}%` }}
                        transition={{ duration: prefersReduced ? 0.01 : 0.25 }}
                      />
                      <motion.span
                        aria-hidden="true"
                        className="absolute top-1/2 h-6 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-obsidian"
                        animate={{ left: `${markerPct}%` }}
                        transition={{ duration: prefersReduced ? 0.01 : 0.25 }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs text-ink-muted">
                      <span>Worst* P10: {formatInr(p10)}</span>
                      <span>Best* P90: {formatInr(p90)}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-ice bg-surface-subtle p-3.5">
                      <p className="type-label text-[10px] text-ink-muted">Chance of profit</p>
                      <p className="type-numeric mt-1 text-xl text-obsidian">{probPct}%</p>
                    </div>
                    <div className="rounded-xl border border-ice bg-surface-subtle p-3.5">
                      <p className="type-label text-[10px] text-ink-muted">Break-even orders</p>
                      <p className="type-numeric mt-1 text-xl text-obsidian">
                        {breakEven !== null ? breakEven : "Hidden"}
                      </p>
                    </div>
                    <div className="col-span-2 rounded-xl border border-powder bg-powder/30 p-3.5 sm:col-span-1">
                      <p className="type-label text-[10px] text-obsidian">Best* P90</p>
                      <p className="type-numeric mt-1 text-xl text-obsidian">{formatInr(p90)}</p>
                    </div>
                  </div>

                  <div className="flex flex-col items-start justify-between gap-3 border-t border-ice pt-4 sm:flex-row sm:items-center">
                    <p className="text-xs text-ink-muted">
                      *P10/P90 percentiles from sample assumptions — not guarantees.
                    </p>
                    <Button asChild variant="primary" size="sm" data-cursor-label="SIMULATE">
                      <Link href="/demo/simulator">
                        Open full simulator
                        <ArrowRight className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </div>
            </div>
          </Card>
        </Reveal>
      </div>
    </section>
  );
}
