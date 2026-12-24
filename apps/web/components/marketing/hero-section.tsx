"use client";

import Link from "next/link";
import { ArrowDown, ArrowRight } from "lucide-react";

import { CountUp, Reveal, Stagger, StaggerItem } from "@/components/motion";
import { Button, Card, CardContent, CardHeader, ProvenanceBadge } from "@/components/ui";
import { HERO_META } from "@/content/landing";
import { DEMO_NUMERIC_INPUTS } from "@/content/demo";
import { calculateFinance, formatInr } from "@/lib/finance";
import { getDemoFinanceInputs } from "@/lib/finance-form";
import { DEFAULT_SIMULATION_RUNS, runSimulation } from "@/lib/simulator";
import {
  ZERO_SCENARIO_OVERRIDES,
  buildSimulatorInputs,
  getDemoBoundsState,
} from "@/lib/simulator-form";

const INR_FORMATTER = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

const DEMO_FINANCE_INPUTS = getDemoFinanceInputs();
const DEMO_FINANCE_RESULT = calculateFinance(DEMO_FINANCE_INPUTS);
const DEMO_SIM_INPUTS = buildSimulatorInputs(
  DEMO_FINANCE_INPUTS,
  getDemoBoundsState(),
  ZERO_SCENARIO_OVERRIDES,
  DEMO_NUMERIC_INPUTS.seed,
  DEFAULT_SIMULATION_RUNS,
);
const DEMO_SIM_RESULT = runSimulation(DEMO_SIM_INPUTS);

const HERO_COMPUTED = {
  ideaLabel: HERO_META.ideaLabel,
  budgetInr: HERO_META.budgetInr,
  worstP10: DEMO_SIM_RESULT.ok ? Math.round(DEMO_SIM_RESULT.value.p10Profit) : 0,
  likelyP50: DEMO_SIM_RESULT.ok ? Math.round(DEMO_SIM_RESULT.value.p50Profit) : 0,
  bestP90: DEMO_SIM_RESULT.ok ? Math.round(DEMO_SIM_RESULT.value.p90Profit) : 0,
  breakEvenOrders: DEMO_FINANCE_RESULT.ok ? (DEMO_FINANCE_RESULT.value.breakEvenOrders ?? 0) : 0,
};

const RANGE_SPAN = Math.max(1, HERO_COMPUTED.bestP90 - HERO_COMPUTED.worstP10);
const P50_PCT = Math.min(
  100,
  Math.max(0, ((HERO_COMPUTED.likelyP50 - HERO_COMPUTED.worstP10) / RANGE_SPAN) * 100),
);

export function HeroSection() {
  return (
    <section
      aria-labelledby="hero-heading"
      className="relative overflow-x-clip bg-linen pt-10 pb-16 md:pt-16 md:pb-24"
    >
      <div className="container-marketing grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
        {/* Left copy */}
        <Stagger
          immediate
          staggerDelay={0.06}
          className="flex flex-col items-start gap-6 lg:col-span-6"
        >
          <StaggerItem>
            <p className="type-label inline-flex flex-wrap items-center gap-x-1.5 rounded-2xl border border-card-border bg-cotton px-3.5 py-1.5 text-ink sm:rounded-full">
              <span>For India&apos;s first-time D2C founders</span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">₹50K–₹5L</span>
            </p>
          </StaggerItem>

          <StaggerItem>
            <h1 id="hero-heading" className="type-display max-w-xl text-ink">
              Simulate before you invest.
            </h1>
          </StaggerItem>

          <StaggerItem>
            <p className="type-body-lg max-w-lg text-ink-muted">
              Test your D2C idea&apos;s profit range, costs, and legal steps before spending your
              first rupee.
            </p>
          </StaggerItem>

          <StaggerItem>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button asChild variant="primary" size="lg">
                <Link href="/demo">
                  Try the demo
                  <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <a href="#how-it-works">
                  See how it works
                  <ArrowDown className="size-4" strokeWidth={1.5} aria-hidden="true" />
                </a>
              </Button>
            </div>
          </StaggerItem>
        </Stagger>

        {/* Right Simulator preview card with subtle orbit-ring brand motif */}
        <div className="relative flex justify-center lg:col-span-6 lg:justify-end">
          {/* Concentric orbit rings (only continuous animation in hero; disabled under reduced motion) */}
          <svg
            viewBox="0 0 420 420"
            fill="none"
            aria-hidden="true"
            className="animate-orbit pointer-events-none absolute top-1/2 left-1/2 -z-0 hidden h-[440px] w-[440px] -translate-x-1/2 -translate-y-1/2 text-powder sm:block"
          >
            <circle
              cx="210"
              cy="210"
              r="196"
              stroke="currentColor"
              strokeWidth="1"
              opacity="0.45"
            />
            <circle
              cx="210"
              cy="210"
              r="158"
              stroke="currentColor"
              strokeWidth="1"
              strokeDasharray="6 8"
              opacity="0.55"
            />
            <circle
              cx="210"
              cy="210"
              r="118"
              stroke="currentColor"
              strokeWidth="1"
              opacity="0.35"
            />
            <circle cx="210" cy="14" r="4" fill="currentColor" opacity="0.7" />
          </svg>

          <Reveal immediate delay={0.18} y={20} className="relative z-10 w-full max-w-md">
            <Card className="rounded-xl border-card-border bg-surface shadow-lg">
              <CardHeader className="gap-3 border-b border-ice pb-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="type-label text-ink-muted">{HERO_COMPUTED.ideaLabel}</span>
                  <ProvenanceBadge provenance="sample" />
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-display text-lg font-semibold text-ink">
                    Monthly profit range
                  </p>
                  <span className="type-small type-numeric text-ink-muted">
                    Budget ₹{INR_FORMATTER.format(HERO_COMPUTED.budgetInr)}
                  </span>
                </div>
                <p className="text-xs text-ink-muted">
                  Computed from sample Jaipur perfume assumptions (
                  {DEMO_NUMERIC_INPUTS.runs.toLocaleString("en-IN")} runs, seed{" "}
                  {DEMO_NUMERIC_INPUTS.seed}).
                </p>
              </CardHeader>

              <CardContent className="flex flex-col gap-6 pt-6">
                {/* P10 / P50 / P90 range bar (labelled; never color alone) */}
                <div className="flex flex-col gap-3">
                  <div
                    className="relative flex h-4 w-full items-center overflow-hidden rounded-full border border-ice bg-linen"
                    role="img"
                    aria-label={`Sample profit range bar from ${formatInr(HERO_COMPUTED.worstP10)} worst P10 to ${formatInr(HERO_COMPUTED.bestP90)} best P90, with ${formatInr(HERO_COMPUTED.likelyP50)} likely P50`}
                  >
                    <div className="h-full bg-taupe/70" style={{ width: `${P50_PCT}%` }} />
                    <div className="h-full bg-powder" style={{ width: `${100 - P50_PCT}%` }} />
                    <span
                      aria-hidden="true"
                      className="absolute top-1/2 h-5 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink"
                      style={{ left: `${P50_PCT}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                    <div className="flex flex-col gap-0.5 rounded-md border border-ice bg-linen/70 p-2 sm:p-2.5">
                      <span className="type-label text-ink-muted">Worst* P10</span>
                      <CountUp
                        value={HERO_COMPUTED.worstP10}
                        prefix="₹"
                        format="inr"
                        className="type-numeric text-xs whitespace-nowrap text-ink sm:text-base"
                      />
                    </div>
                    <div className="flex flex-col gap-0.5 rounded-md border border-ink bg-ink p-2 text-linen sm:p-2.5">
                      <span className="type-label text-linen/80">Likely P50</span>
                      <CountUp
                        value={HERO_COMPUTED.likelyP50}
                        prefix="₹"
                        format="inr"
                        className="type-numeric text-xs whitespace-nowrap text-linen sm:text-base"
                      />
                    </div>
                    <div className="flex flex-col gap-0.5 rounded-md border border-powder bg-powder/35 p-2 sm:p-2.5">
                      <span className="type-label text-ink">Best* P90</span>
                      <CountUp
                        value={HERO_COMPUTED.bestP90}
                        prefix="₹"
                        format="inr"
                        className="type-numeric text-xs whitespace-nowrap text-ink sm:text-base"
                      />
                    </div>
                  </div>
                </div>

                {/* Break-even KPI */}
                <div className="flex items-center justify-between gap-4 rounded-lg border border-card-border bg-cotton/70 px-4 py-3">
                  <div>
                    <p className="type-label text-ink-muted">Estimated break-even</p>
                    <p className="text-xs text-ink-muted">Orders before returns</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <CountUp
                      value={HERO_COMPUTED.breakEvenOrders}
                      suffix=" orders"
                      className="type-numeric text-lg whitespace-nowrap text-ink sm:text-xl"
                    />
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-ink-muted">
                  *Worst/Best = 10th/90th percentile, not absolute extremes. Estimates are ranges,
                  not guarantees.
                </p>
              </CardContent>
            </Card>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
