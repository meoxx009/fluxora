"use client";

import * as React from "react";
import Link from "next/link";
import { motion, useMotionValue, useSpring } from "motion/react";
import { ArrowDown, ArrowRight } from "lucide-react";

import { CountUp, Stagger, StaggerItem, WordReveal } from "@/components/motion";
import { useHydratedReducedMotion } from "@/components/motion/use-hydrated-reduced-motion";
import { Button, Card, CardContent, CardHeader, ProvenanceBadge } from "@/components/ui";
import { DEMO_NUMERIC_INPUTS } from "@/content/demo";
import { HERO_META } from "@/content/landing";
import { calculateFinance, formatInr } from "@/lib/finance";
import { getDemoFinanceInputs } from "@/lib/finance-form";
import { DEFAULT_SIMULATION_RUNS, runSimulation, type ScenarioOverrides } from "@/lib/simulator";
import { buildSimulatorInputs, getDemoBoundsState } from "@/lib/simulator-form";
import { cn } from "@/lib/utils";

const INR_FORMATTER = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const DEMO_FINANCE_INPUTS = getDemoFinanceInputs();
const DEMO_BOUNDS = getDemoBoundsState();

interface HeroScenario {
  id: string;
  label: string;
  overrides: Required<ScenarioOverrides>;
}

const HERO_SCENARIOS: readonly HeroScenario[] = [
  {
    id: "base",
    label: "Baseline",
    overrides: { priceChangePct: 0, adBudgetChangePct: 0, costChangePct: 0, demandDropPct: 0 },
  },
  {
    id: "price-up",
    label: "Price +10%",
    overrides: { priceChangePct: 0.1, adBudgetChangePct: 0, costChangePct: 0, demandDropPct: 0 },
  },
  {
    id: "ads-up",
    label: "Ads +25%",
    overrides: { priceChangePct: 0, adBudgetChangePct: 0.25, costChangePct: 0, demandDropPct: 0 },
  },
  {
    id: "cost-down",
    label: "Cost −10%",
    overrides: { priceChangePct: 0, adBudgetChangePct: 0, costChangePct: -0.1, demandDropPct: 0 },
  },
];

function computeHeroSnapshot(overrides: Required<ScenarioOverrides>) {
  const simInputs = buildSimulatorInputs(
    DEMO_FINANCE_INPUTS,
    DEMO_BOUNDS,
    overrides,
    DEMO_NUMERIC_INPUTS.seed,
    DEFAULT_SIMULATION_RUNS,
  );
  const simRes = runSimulation(simInputs);
  const finRes = calculateFinance({
    ...DEMO_FINANCE_INPUTS,
    sellingPriceP: simInputs.sellingPriceP,
    adSpendA: simInputs.adSpendA,
    unitCostC: simInputs.unitCostC,
  });

  return {
    worstP10: simRes.ok ? Math.round(simRes.value.p10Profit) : 0,
    likelyP50: simRes.ok ? Math.round(simRes.value.p50Profit) : 0,
    bestP90: simRes.ok ? Math.round(simRes.value.p90Profit) : 0,
    probPct: simRes.ok ? Math.round(simRes.value.probProfitPositive * 100) : 0,
    breakEvenOrders: simRes.ok
      ? (simRes.value.breakEvenOrders ?? 0)
      : finRes.ok
        ? (finRes.value.breakEvenOrders ?? 0)
        : 0,
  };
}

export function HeroSection() {
  const prefersReduced = useHydratedReducedMotion();
  const [activeId, setActiveId] = React.useState<string>("base");
  const cardRef = React.useRef<HTMLDivElement>(null);

  const parallaxX = useMotionValue(0);
  const parallaxY = useMotionValue(0);
  const smoothX = useSpring(parallaxX, { stiffness: 180, damping: 24 });
  const smoothY = useSpring(parallaxY, { stiffness: 180, damping: 24 });

  const activeScenario = HERO_SCENARIOS.find((s) => s.id === activeId) ?? HERO_SCENARIOS[0]!;
  const snapshot = React.useMemo(
    () => computeHeroSnapshot(activeScenario.overrides),
    [activeScenario],
  );

  const rangeSpan = Math.max(1, snapshot.bestP90 - snapshot.worstP10);
  const p50Pct = Math.min(
    100,
    Math.max(0, ((snapshot.likelyP50 - snapshot.worstP10) / rangeSpan) * 100),
  );

  const handleParallax = (event: React.PointerEvent<HTMLElement>) => {
    if (prefersReduced || event.pointerType !== "mouse" || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const dx = (event.clientX - (rect.left + rect.width / 2)) / Math.max(1, rect.width);
    const dy = (event.clientY - (rect.top + rect.height / 2)) / Math.max(1, rect.height);
    parallaxX.set(Math.max(-10, Math.min(10, dx * 12)));
    parallaxY.set(Math.max(-8, Math.min(8, dy * 10)));
  };

  const resetParallax = () => {
    parallaxX.set(0);
    parallaxY.set(0);
  };

  return (
    <section
      aria-labelledby="hero-heading"
      onPointerMove={handleParallax}
      onPointerLeave={resetParallax}
      className="relative overflow-x-clip bg-canvas pt-10 pb-16 md:pt-16 md:pb-24"
    >
      <div className="container-marketing grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
        {/* Left editorial copy */}
        <Stagger
          immediate
          staggerDelay={0.07}
          className="flex flex-col items-start gap-6 lg:col-span-6"
        >
          <StaggerItem>
            <p className="type-label inline-flex flex-wrap items-center gap-2 rounded-full border border-ice bg-canvas px-3.5 py-1.5 text-ink shadow-sm">
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-lime ring-1 ring-obsidian/40"
              />
              <span>For India&apos;s first-time D2C founders</span>
              <span aria-hidden="true" className="text-ink-muted">
                ·
              </span>
              <span className="whitespace-nowrap">₹50K–₹5L</span>
            </p>
          </StaggerItem>

          <WordReveal
            id="hero-heading"
            text="Simulate before you invest."
            highlightWord="invest"
            className="type-display max-w-xl text-obsidian"
          />

          <StaggerItem>
            <p className="type-body-lg max-w-lg text-ink-muted">
              FLUXORA turns gut-feeling D2C ideas into tested profit ranges, unit economics, legal
              checklists, and supplier shortlists before you spend your first rupee.
            </p>
          </StaggerItem>

          <StaggerItem>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button asChild variant="primary" size="lg" data-cursor-label="OPEN">
                <Link href="/demo">
                  Try the demo
                  <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" data-cursor-label="VIEW">
                <a href="#how-it-works">
                  See how it works
                  <ArrowDown className="size-4" strokeWidth={1.75} aria-hidden="true" />
                </a>
              </Button>
            </div>
          </StaggerItem>

          <StaggerItem>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs font-medium text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-obsidian" />
                Runs in your browser
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full bg-powder ring-1 ring-obsidian/20"
                />
                Zero login needed for demo
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-taupe" />
                Estimates, never guarantees
              </span>
            </div>
          </StaggerItem>
        </Stagger>

        {/* Right interactive dashboard preview card with subtle parallax & orbit rings */}
        <div ref={cardRef} className="relative flex justify-center lg:col-span-6 lg:justify-end">
          <svg
            viewBox="0 0 460 460"
            fill="none"
            aria-hidden="true"
            className="animate-orbit pointer-events-none absolute top-1/2 left-1/2 z-0 hidden h-[460px] w-[460px] -translate-x-1/2 -translate-y-1/2 text-powder sm:block"
          >
            <circle cx="230" cy="230" r="214" stroke="currentColor" strokeWidth="1" opacity="0.5" />
            <circle
              cx="230"
              cy="230"
              r="174"
              stroke="currentColor"
              strokeWidth="1"
              strokeDasharray="6 9"
              opacity="0.65"
            />
            <circle
              cx="230"
              cy="230"
              r="130"
              stroke="currentColor"
              strokeWidth="1"
              opacity="0.35"
            />
            <circle cx="230" cy="16" r="4.5" className="fill-obsidian" />
          </svg>

          <motion.div
            style={prefersReduced ? undefined : { x: smoothX, y: smoothY }}
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: prefersReduced ? 0.01 : 0.65,
              delay: 0.16,
              ease: [0.22, 1, 0.36, 1],
            }}
            data-cursor-label="SIMULATE"
            className="relative z-10 w-full max-w-md"
          >
            <Card className="rounded-2xl border-card-border-strong bg-canvas shadow-lg">
              <CardHeader className="gap-3 border-b border-ice pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="type-label text-ink-muted">{HERO_META.ideaLabel}</span>
                  <ProvenanceBadge provenance="sample" />
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-display text-lg font-semibold text-obsidian">
                    Monthly profit range
                  </p>
                  <span className="type-small type-numeric text-ink-muted">
                    Budget ₹{INR_FORMATTER.format(HERO_META.budgetInr)}
                  </span>
                </div>

                {/* Interactive scenario chips powered by real engine */}
                <div
                  role="tablist"
                  aria-label="Preview scenarios"
                  className="flex flex-wrap gap-1.5 pt-1"
                >
                  {HERO_SCENARIOS.map((scenario) => {
                    const isSelected = scenario.id === activeId;
                    return (
                      <button
                        key={scenario.id}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        onClick={() => setActiveId(scenario.id)}
                        className={cn(
                          "relative min-h-8 cursor-pointer rounded-full border px-3 text-xs font-medium transition-colors duration-150 motion-reduce:transition-none",
                          isSelected
                            ? "border-obsidian bg-obsidian text-canvas"
                            : "border-ice bg-surface-subtle text-ink hover:border-obsidian/30",
                        )}
                      >
                        {isSelected && (
                          <span
                            aria-hidden="true"
                            className="mr-1.5 inline-block size-1.5 rounded-full bg-lime align-middle"
                          />
                        )}
                        {scenario.label}
                      </button>
                    );
                  })}
                </div>
              </CardHeader>

              <CardContent className="flex flex-col gap-5 pt-5">
                <div className="flex flex-col gap-3">
                  <div
                    className="relative flex h-4 w-full items-center overflow-hidden rounded-full border border-ice bg-surface-subtle"
                    role="img"
                    aria-label={`Sample profit range bar from ${formatInr(snapshot.worstP10)} worst P10 to ${formatInr(snapshot.bestP90)} best P90, with ${formatInr(snapshot.likelyP50)} likely P50`}
                  >
                    <motion.div
                      className="h-full bg-taupe/75"
                      animate={{ width: `${p50Pct}%` }}
                      transition={{
                        duration: prefersReduced ? 0.01 : 0.35,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                    />
                    <motion.div
                      className="h-full bg-powder"
                      animate={{ width: `${100 - p50Pct}%` }}
                      transition={{
                        duration: prefersReduced ? 0.01 : 0.35,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                    />
                    <motion.span
                      aria-hidden="true"
                      className="absolute top-1/2 h-5 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-obsidian"
                      animate={{ left: `${p50Pct}%` }}
                      transition={{
                        duration: prefersReduced ? 0.01 : 0.35,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                    <div className="flex flex-col gap-0.5 rounded-lg border border-ice bg-surface-subtle p-2 sm:p-2.5">
                      <span className="type-label text-[10px] text-ink-muted sm:text-[11px]">
                        Worst* P10
                      </span>
                      <CountUp
                        value={snapshot.worstP10}
                        prefix="₹"
                        format="inr"
                        className="type-numeric text-xs whitespace-nowrap text-ink sm:text-base"
                      />
                    </div>
                    <div className="flex flex-col gap-0.5 rounded-lg border border-obsidian bg-obsidian p-2 text-canvas sm:p-2.5">
                      <span className="type-label text-[10px] text-powder sm:text-[11px]">
                        Likely P50
                      </span>
                      <CountUp
                        value={snapshot.likelyP50}
                        prefix="₹"
                        format="inr"
                        className="type-numeric text-xs whitespace-nowrap text-canvas sm:text-base"
                      />
                    </div>
                    <div className="flex flex-col gap-0.5 rounded-lg border border-powder bg-powder/35 p-2 sm:p-2.5">
                      <span className="type-label text-[10px] text-obsidian sm:text-[11px]">
                        Best* P90
                      </span>
                      <CountUp
                        value={snapshot.bestP90}
                        prefix="₹"
                        format="inr"
                        className="type-numeric text-xs whitespace-nowrap text-obsidian sm:text-base"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-lg border border-ice bg-canvas px-3.5 py-2.5">
                    <p className="type-label text-[10px] text-ink-muted">Break-even</p>
                    <CountUp
                      value={snapshot.breakEvenOrders}
                      suffix=" orders"
                      className="type-numeric text-base whitespace-nowrap text-obsidian sm:text-lg"
                    />
                  </div>
                  <div className="rounded-lg border border-ice bg-canvas px-3.5 py-2.5">
                    <p className="type-label text-[10px] text-ink-muted">Chance of profit</p>
                    <p className="type-numeric text-base whitespace-nowrap text-obsidian sm:text-lg">
                      {snapshot.probPct}%
                    </p>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-ink-muted">
                  *Worst/Best = 10th/90th percentile (
                  {DEMO_NUMERIC_INPUTS.runs.toLocaleString("en-IN")} runs, seed{" "}
                  {DEMO_NUMERIC_INPUTS.seed}). Estimates are ranges, not guarantees.
                </p>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
