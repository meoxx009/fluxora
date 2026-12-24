"use client";

import * as React from "react";
import { motion, useMotionValue, useSpring } from "motion/react";
import { ArrowDown } from "lucide-react";

import { CountUp, Stagger, StaggerItem, WordReveal } from "@/components/motion";
import { useHydratedReducedMotion } from "@/components/motion/use-hydrated-reduced-motion";
import { Button, Card, CardContent, CardHeader, ProvenanceBadge } from "@/components/ui";
import { DEMO_NUMERIC_INPUTS } from "@/content/demo";
import { calculateFinance, formatInr } from "@/lib/finance";
import { getDemoFinanceInputs } from "@/lib/finance-form";
import { DEFAULT_SIMULATION_RUNS, runSimulation } from "@/lib/simulator";
import {
  ZERO_SCENARIO_OVERRIDES,
  buildSimulatorInputs,
  getDemoBoundsState,
} from "@/lib/simulator-form";
import { cn } from "@/lib/utils";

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

const HERO_DATA = {
  p10: DEMO_SIM_RESULT.ok ? Math.round(DEMO_SIM_RESULT.value.p10Profit) : 0,
  p50: DEMO_SIM_RESULT.ok ? Math.round(DEMO_SIM_RESULT.value.p50Profit) : 0,
  p90: DEMO_SIM_RESULT.ok ? Math.round(DEMO_SIM_RESULT.value.p90Profit) : 0,
  breakEven: DEMO_FINANCE_RESULT.ok ? (DEMO_FINANCE_RESULT.value.breakEvenOrders ?? 0) : 0,
};

const RANGE_SPAN = Math.max(1, HERO_DATA.p90 - HERO_DATA.p10);
const P50_PCT = Math.min(100, Math.max(0, ((HERO_DATA.p50 - HERO_DATA.p10) / RANGE_SPAN) * 100));

export function HeroSection() {
  const prefersReduced = useHydratedReducedMotion();
  const sectionRef = React.useRef<HTMLElement>(null);
  const [inView, setInView] = React.useState(true);

  const parallaxX = useMotionValue(0);
  const parallaxY = useMotionValue(0);
  const smoothX = useSpring(parallaxX, { stiffness: 160, damping: 24 });
  const smoothY = useSpring(parallaxY, { stiffness: 160, damping: 24 });

  React.useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => setInView(entries[0]?.isIntersecting ?? true),
      { threshold: 0.05 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleParallax = (event: React.PointerEvent<HTMLElement>) => {
    if (prefersReduced || event.pointerType !== "mouse" || !sectionRef.current) return;
    const rect = sectionRef.current.getBoundingClientRect();
    const dx = (event.clientX - (rect.left + rect.width / 2)) / Math.max(1, rect.width);
    const dy = (event.clientY - (rect.top + rect.height / 2)) / Math.max(1, rect.height);
    parallaxX.set(Math.max(-10, Math.min(10, dx * 14)));
    parallaxY.set(Math.max(-8, Math.min(8, dy * 10)));
  };

  const resetParallax = () => {
    parallaxX.set(0);
    parallaxY.set(0);
  };

  const pauseClass = !inView || prefersReduced ? "is-paused" : "";

  return (
    <section
      ref={sectionRef}
      aria-labelledby="hero-heading"
      onPointerMove={handleParallax}
      onPointerLeave={resetParallax}
      className="relative overflow-clip bg-canvas pt-10 pb-16 md:pt-16 md:pb-24"
    >
      <div className="container-marketing grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
        {/* Left editorial copy */}
        <Stagger
          immediate
          staggerDelay={0.07}
          className="relative z-10 flex flex-col items-start gap-6 lg:col-span-6"
        >
          <StaggerItem>
            <p className="type-label inline-flex items-center gap-2 rounded-full border border-ice bg-canvas px-3.5 py-1.5 text-ink shadow-sm">
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-lime ring-1 ring-obsidian/40"
              />
              <span>Decision brain for D2C founders</span>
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
              Understand demand signals, test profit ranges, and map legal and supplier steps before
              committing your first rupee.
            </p>
          </StaggerItem>

          <StaggerItem>
            <Button asChild variant="primary" size="lg" data-cursor-label="VIEW">
              <a href="#how-it-works">
                See how it works
                <ArrowDown className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </a>
            </Button>
          </StaggerItem>

          <StaggerItem>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-sm font-medium text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-obsidian" />
                Browser-side engine
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-powder" />
                Explicit provenance
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-taupe" />
                Ranges, not guarantees
              </span>
            </div>
          </StaggerItem>
        </Stagger>

        {/* Right compact financial visualization + subtle orbital rings */}
        <div className="relative flex justify-center py-6 lg:col-span-6 lg:justify-end">
          {/* Concentric orbital rings behind the card */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 z-0 h-[360px] w-[360px] -translate-x-1/2 -translate-y-1/2 sm:h-[460px] sm:w-[460px] lg:left-[56%]"
          >
            {/* Outer solid orbit (34s clockwise) with obsidian + subtle lime orbital markers */}
            <svg
              viewBox="0 0 460 460"
              fill="none"
              className={cn("animate-orbit h-full w-full text-powder", pauseClass)}
              style={{ animationDuration: "34s" }}
            >
              <circle
                cx="230"
                cy="230"
                r="220"
                stroke="currentColor"
                strokeWidth="1.1"
                opacity="0.6"
              />
              <circle cx="230" cy="10" r="4.5" className="fill-obsidian" />
              <circle
                cx="450"
                cy="230"
                r="3.5"
                className="fill-lime stroke-obsidian/60"
                strokeWidth="1"
              />
            </svg>
            {/* Middle dashed orbit (26s counter-clockwise) */}
            <svg
              viewBox="0 0 460 460"
              fill="none"
              className={cn(
                "animate-orbit-slow absolute inset-0 h-full w-full text-ice",
                pauseClass,
              )}
              style={{ animationDuration: "26s" }}
            >
              <circle
                cx="230"
                cy="230"
                r="174"
                stroke="currentColor"
                strokeWidth="1.25"
                strokeDasharray="6 10"
              />
              <circle cx="404" cy="230" r="3.5" className="fill-powder" />
            </svg>
            {/* Inner orbit (40s slow clockwise + subtle float, properly overlaid with absolute inset-0) */}
            <div className={cn("animate-hero-float absolute inset-0 h-full w-full", pauseClass)}>
              <svg
                viewBox="0 0 460 460"
                fill="none"
                className={cn("animate-orbit h-full w-full", pauseClass)}
                style={{ animationDuration: "40s" }}
              >
                <circle cx="230" cy="230" r="128" className="stroke-taupe/35" strokeWidth="1" />
                <circle cx="230" cy="358" r="2.75" className="fill-taupe/70" />
              </svg>
            </div>
          </div>

          <motion.div
            style={prefersReduced ? undefined : { x: smoothX, y: smoothY }}
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: prefersReduced ? 0.01 : 0.6,
              delay: 0.14,
              ease: [0.22, 1, 0.36, 1],
            }}
            data-cursor-label="EXPLORE"
            className="relative z-10 w-full max-w-[390px]"
          >
            <Card className="rounded-2xl border-card-border-strong bg-canvas shadow-lg">
              <CardHeader className="gap-2 pb-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="type-label text-ink-muted">Sample scenario</span>
                  <ProvenanceBadge provenance="sample" />
                </div>
                <p className="font-display text-xl font-bold text-obsidian">Profit outlook</p>
              </CardHeader>

              <CardContent className="flex flex-col gap-5">
                {/* Single clean P10 / P50 / P90 range visualization */}
                <div className="flex flex-col gap-3">
                  <div
                    className="relative flex h-3.5 w-full items-center overflow-hidden rounded-full border border-ice bg-surface-subtle"
                    role="img"
                    aria-label={`Sample profit range from ${formatInr(HERO_DATA.p10)} P10 to ${formatInr(HERO_DATA.p90)} P90 with ${formatInr(HERO_DATA.p50)} P50`}
                  >
                    <div className="h-full bg-taupe/75" style={{ width: `${P50_PCT}%` }} />
                    <div className="h-full bg-powder" style={{ width: `${100 - P50_PCT}%` }} />
                    <span
                      aria-hidden="true"
                      className="absolute top-1/2 h-5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-obsidian"
                      style={{ left: `${P50_PCT}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="flex flex-col gap-0.5 rounded-lg border border-ice bg-surface-subtle p-2.5">
                      <span className="type-label text-[10px] text-ink-muted">P10</span>
                      <CountUp
                        value={HERO_DATA.p10}
                        prefix="₹"
                        format="inr"
                        className="type-numeric text-xs whitespace-nowrap text-ink sm:text-sm"
                      />
                    </div>
                    <div className="flex flex-col gap-0.5 rounded-lg border border-obsidian bg-obsidian p-2.5 text-canvas">
                      <span className="type-label text-[10px] text-powder">P50</span>
                      <CountUp
                        value={HERO_DATA.p50}
                        prefix="₹"
                        format="inr"
                        className="type-numeric text-xs whitespace-nowrap text-canvas sm:text-sm"
                      />
                    </div>
                    <div className="flex flex-col gap-0.5 rounded-lg border border-powder bg-powder/35 p-2.5">
                      <span className="type-label text-[10px] text-obsidian">P90</span>
                      <CountUp
                        value={HERO_DATA.p90}
                        prefix="₹"
                        format="inr"
                        className="type-numeric text-xs whitespace-nowrap text-obsidian sm:text-sm"
                      />
                    </div>
                  </div>
                </div>

                {/* Compact break-even indicator */}
                <div className="flex items-center justify-between border-t border-ice pt-4">
                  <span className="type-label text-ink-muted">Break-even</span>
                  <CountUp
                    value={HERO_DATA.breakEven}
                    suffix=" orders"
                    className="type-numeric text-base text-obsidian"
                  />
                </div>

                <p className="text-xs text-ink-muted">
                  Illustrative estimate from editable assumptions — not a guarantee.
                </p>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
