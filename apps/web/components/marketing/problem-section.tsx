"use client";

import * as React from "react";
import { useAnimationFrame } from "motion/react";

import { Reveal } from "@/components/motion";
import { useHydratedReducedMotion } from "@/components/motion/use-hydrated-reduced-motion";
import { PROBLEM_POINTS } from "@/content/landing";

const CYCLE_MS = 12000; // Calm ~12s full circulation cycle
const NODE_XS = [100, 300, 500, 700, 900] as const;

// Desktop normalized coordinates (viewBox 0 0 1000 100)
// Root exits at (500, 0), trunk drops to rail y=46, rail spans x=100..900,
// 5 child drops descend to circular nodes at y=86, short stems connect cards at y=100.
const DESKTOP_CIRCULATION_D =
  "M500 0 L500 46 L100 46 L100 86 L100 46 L300 46 L300 86 L300 46 L500 46 L500 86 L500 46 L700 46 L700 86 L700 46 L900 46 L900 86 L900 46 L500 46 L500 0";

interface Waypoint {
  x: number;
  y: number;
  node?: number;
}

const WAYPOINTS: readonly Waypoint[] = [
  { x: 500, y: 0 },
  { x: 500, y: 46 },
  { x: 100, y: 46 },
  { x: 100, y: 86, node: 0 },
  { x: 100, y: 86, node: 0 }, // brief dwell
  { x: 100, y: 46 },
  { x: 300, y: 46 },
  { x: 300, y: 86, node: 1 },
  { x: 300, y: 86, node: 1 },
  { x: 300, y: 46 },
  { x: 500, y: 46 },
  { x: 500, y: 86, node: 2 },
  { x: 500, y: 86, node: 2 },
  { x: 500, y: 46 },
  { x: 700, y: 46 },
  { x: 700, y: 86, node: 3 },
  { x: 700, y: 86, node: 3 },
  { x: 700, y: 46 },
  { x: 900, y: 46 },
  { x: 900, y: 86, node: 4 },
  { x: 900, y: 86, node: 4 },
  { x: 900, y: 46 },
  { x: 500, y: 46 },
  { x: 500, y: 0 },
];

const SEGMENT_WEIGHTS: number[] = [];
let TOTAL_WEIGHT = 0;
for (let i = 0; i < WAYPOINTS.length - 1; i += 1) {
  const a = WAYPOINTS[i]!;
  const b = WAYPOINTS[i + 1]!;
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const w = dist === 0 ? 190 : dist;
  SEGMENT_WEIGHTS.push(w);
  TOTAL_WEIGHT += w;
}

function sampleDesktopPoint(progress: number): {
  x: number;
  y: number;
  activeNode: number | null;
} {
  const target = Math.max(0, Math.min(1, progress)) * TOTAL_WEIGHT;
  let acc = 0;
  for (let i = 0; i < SEGMENT_WEIGHTS.length; i += 1) {
    const w = SEGMENT_WEIGHTS[i]!;
    if (target <= acc + w || i === SEGMENT_WEIGHTS.length - 1) {
      const a = WAYPOINTS[i]!;
      const b = WAYPOINTS[i + 1]!;
      const t = w === 0 ? 1 : Math.max(0, Math.min(1, (target - acc) / w));
      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t;
      let activeNode: number | null = null;
      if (a.node !== undefined && t < 0.72) activeNode = a.node;
      else if (b.node !== undefined && t > 0.35) activeNode = b.node;
      return { x, y, activeNode };
    }
    acc += w;
  }
  return { x: 500, y: 0, activeNode: null };
}

// Compute stroke-dashoffset progress along the raw SVG path length for the flowing lime comet
function computePathProgress(progress: number): number {
  const target = Math.max(0, Math.min(1, progress)) * TOTAL_WEIGHT;
  let acc = 0;
  let rawTotal = 0;
  for (let i = 0; i < WAYPOINTS.length - 1; i += 1) {
    rawTotal += Math.hypot(
      WAYPOINTS[i + 1]!.x - WAYPOINTS[i]!.x,
      WAYPOINTS[i + 1]!.y - WAYPOINTS[i]!.y,
    );
  }
  let rawAcc = 0;
  for (let i = 0; i < SEGMENT_WEIGHTS.length; i += 1) {
    const w = SEGMENT_WEIGHTS[i]!;
    const a = WAYPOINTS[i]!;
    const b = WAYPOINTS[i + 1]!;
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    if (target <= acc + w || i === SEGMENT_WEIGHTS.length - 1) {
      const t = w === 0 ? 1 : Math.max(0, Math.min(1, (target - acc) / w));
      return rawTotal === 0 ? 0 : (rawAcc + segLen * t) / rawTotal;
    }
    acc += w;
    rawAcc += segLen;
  }
  return 0;
}

export function ProblemSection() {
  const prefersReduced = useHydratedReducedMotion();
  const sectionRef = React.useRef<HTMLElement>(null);
  const pulsePathRef = React.useRef<SVGPathElement>(null);
  const desktopDotRef = React.useRef<HTMLSpanElement>(null);
  const mobileDotRef = React.useRef<HTMLSpanElement>(null);
  const desktopNodeRefs = React.useRef<Array<HTMLSpanElement | null>>([]);
  const mobileNodeRefs = React.useRef<Array<HTMLSpanElement | null>>([]);
  const cardRefs = React.useRef<Array<HTMLElement | null>>([]);
  const elapsedRef = React.useRef(0);
  const inViewRef = React.useRef(false);
  const lastActiveRef = React.useRef<number | null>(null);

  const setActiveDom = React.useCallback((next: number | null) => {
    if (lastActiveRef.current === next) return;
    lastActiveRef.current = next;
    for (let i = 0; i < PROBLEM_POINTS.length; i += 1) {
      const val = i === next ? "true" : "false";
      desktopNodeRefs.current[i]?.setAttribute("data-tree-active", val);
      mobileNodeRefs.current[i]?.setAttribute("data-tree-active", val);
      cardRefs.current[i]?.setAttribute("data-tree-active", val);
    }
  }, []);

  React.useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      inViewRef.current = true;
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        inViewRef.current = entries[0]?.isIntersecting ?? false;
      },
      { threshold: 0.08 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Reset active highlights immediately whenever reduced motion turns on
  React.useEffect(() => {
    if (prefersReduced) {
      setActiveDom(null);
    }
  }, [prefersReduced, setActiveDom]);

  // Single unified animation timeline — zero React re-renders per frame!
  useAnimationFrame((_, delta) => {
    if (prefersReduced || !inViewRef.current) return;
    elapsedRef.current = (elapsedRef.current + delta) % CYCLE_MS;
    const progress = elapsedRef.current / CYCLE_MS;

    // 1. Desktop T-tree dot + flowing Neon Lime stroke comet
    const pt = sampleDesktopPoint(progress);
    const desktopEl = desktopDotRef.current;
    if (desktopEl && desktopEl.parentElement) {
      const w = desktopEl.parentElement.clientWidth;
      const h = desktopEl.parentElement.clientHeight;
      desktopEl.style.transform = `translate3d(${(pt.x / 1000) * w}px, ${(pt.y / 100) * h}px, 0) translate(-50%, -50%)`;
    }

    const pEl = pulsePathRef.current;
    if (pEl) {
      const pathFrac = computePathProgress(progress);
      // pathLength="100": 7-unit bright comet travels along the full connected route
      pEl.setAttribute("stroke-dashoffset", String(100 - pathFrac * 100));
    }

    // 2. Mobile vertical tree dot smoothly travels 0 -> 1 down the 5 cards
    const mEl = mobileDotRef.current;
    if (mEl && mEl.parentElement) {
      const mh = mEl.parentElement.clientHeight;
      const mobileProg = progress <= 0.85 ? progress / 0.85 : (1 - progress) / 0.15;
      mEl.style.transform = `translate3d(0, ${mobileProg * Math.max(0, mh - 12)}px, 0) translate(-50%, 0)`;
    }

    // 3. Synchronized card/node illumination (DOM attribute only — zero React setState!)
    setActiveDom(pt.activeNode);
  });

  return (
    <section
      ref={sectionRef}
      aria-labelledby="problem-heading"
      className="bg-canvas py-16 md:py-24"
    >
      <div className="container-marketing flex flex-col gap-10">
        <Reveal className="mx-auto flex max-w-2xl flex-col items-center gap-3 text-center">
          <p className="type-label text-ink-muted">The problem</p>
          <h2 id="problem-heading" className="type-h2 text-obsidian">
            Five Blind Spots That Drain First-Time Launch Budgets
          </h2>
          <p className="type-body text-ink-muted">
            Most tools jump straight to building a store. Very few help you check these five risks
            before spending money.
          </p>
        </Reveal>

        <div className="flex flex-col items-center">
          {/* Root black pill */}
          <div className="inline-flex items-center gap-2.5 rounded-full border border-obsidian bg-obsidian px-6 py-2.5 shadow-sm">
            <span aria-hidden="true" className="size-2 rounded-full bg-lime" />
            <span className="type-label text-canvas">Launching without validation</span>
          </div>

          {/* ================================================================
           * DESKTOP (lg+): Connected T-Shaped Tree + Continuous Lime Pulse
           * ================================================================ */}
          <div className="w-full" data-tree-layout="desktop">
            <div
              className="relative hidden h-[108px] w-full lg:block"
              data-tree-animation="desktop"
            >
              {/* Static black T-tree skeleton (ALWAYS visible) + glowing lime circulation trail */}
              <svg
                viewBox="0 0 1000 100"
                fill="none"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="h-full w-full overflow-visible"
              >
                {/* Central vertical trunk */}
                <path
                  d="M500 0 L500 46"
                  stroke="#08090B"
                  strokeWidth="2"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                  data-tree-connector="trunk"
                />
                {/* Horizontal branching rail with smooth corner elbows */}
                <path
                  d="M100 58 L100 48 Q100 46 106 46 L894 46 Q900 46 900 48 L900 58"
                  stroke="#08090B"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  data-tree-connector="rail"
                />
                {/* Five vertical child connectors descending through nodes into the 5 cards */}
                {NODE_XS.map((cx, i) => (
                  <path
                    key={cx}
                    d={`M${cx} 46 L${cx} 100`}
                    stroke="#08090B"
                    strokeWidth="2"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                    data-tree-connector={`branch-${i}`}
                  />
                ))}

                {/* Continuous Neon Lime blood-flow circulation comet along the exact connected route */}
                {!prefersReduced && (
                  <path
                    ref={pulsePathRef}
                    d={DESKTOP_CIRCULATION_D}
                    pathLength={100}
                    stroke="#CDF22B"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray="6 94"
                    strokeDashoffset="100"
                    vectorEffect="non-scaling-stroke"
                    data-tree-pulse="true"
                    style={{ filter: "drop-shadow(0 0 5px rgba(205,242,43,0.95))" }}
                  />
                )}
              </svg>

              {/* Center T-junction hub dot */}
              <span
                aria-hidden="true"
                style={{ left: "50%", top: "46%" }}
                className="pointer-events-none absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-obsidian"
              />

              {/* 5 circular destination nodes strictly aligned to the 5 grid columns */}
              {NODE_XS.map((cx, index) => (
                <span
                  key={cx}
                  ref={(el) => {
                    desktopNodeRefs.current[index] = el;
                  }}
                  data-tree-node={`node-${index}`}
                  data-tree-active="false"
                  aria-hidden="true"
                  style={{ left: `${(cx / 1000) * 100}%`, top: "86%" }}
                  className="pointer-events-none absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-obsidian bg-canvas transition-[background-color,border-color,box-shadow,transform] duration-200 motion-reduce:transition-none"
                />
              ))}

              {/* THE single travelling Neon Lime pulse dot (GPU translate3d only) */}
              {!prefersReduced && (
                <span
                  ref={desktopDotRef}
                  data-tree-dot="true"
                  aria-hidden="true"
                  style={{
                    left: 0,
                    top: 0,
                    transform: "translate3d(0px, 0px, 0) translate(-50%, -50%)",
                  }}
                  className="pointer-events-none absolute z-10 size-3.5 rounded-full border-[1.5px] border-obsidian bg-lime shadow-[0_0_12px_rgba(205,242,43,1)] will-change-transform"
                />
              )}
            </div>

            {/* Mobile / tablet continuous elbow bridging centered Root pill -> left spine (x=16px) */}
            <div className="relative h-8 w-full lg:hidden" aria-hidden="true">
              <div className="absolute top-0 left-1/2 h-3.5 w-[2px] -translate-x-1/2 bg-obsidian" />
              <div className="absolute top-3.5 right-1/2 left-4 h-[2px] bg-obsidian" />
              <div className="absolute top-3.5 bottom-0 left-4 w-[2px] bg-obsidian" />
            </div>

            {/* 5 cards: desktop 5-column row (flush against branch stems) / mobile vertical connected tree */}
            <div className="relative w-full">
              {/* Mobile/tablet continuous vertical spine */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 bottom-14 left-4 w-[2px] bg-obsidian lg:hidden"
              >
                {!prefersReduced && (
                  <span
                    ref={mobileDotRef}
                    data-tree-mobile-dot="true"
                    style={{
                      left: "50%",
                      top: 0,
                      transform: "translate3d(0, 0px, 0) translate(-50%, 0)",
                    }}
                    className="absolute size-3 rounded-full border-[1.5px] border-obsidian bg-lime shadow-[0_0_10px_rgba(205,242,43,1)] will-change-transform"
                  />
                )}
              </div>

              <div className="grid w-full grid-cols-1 gap-3 pl-9 sm:pl-10 lg:grid-cols-5 lg:gap-4 lg:pl-0">
                {PROBLEM_POINTS.map(({ id, title, description, Icon }, index) => (
                  <div key={id} className="relative">
                    {/* Mobile horizontal elbow stub + circular node */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 -left-[21px] h-[2px] w-[21px] -translate-y-1/2 bg-obsidian sm:-left-[25px] sm:w-[25px] lg:hidden"
                    />
                    <span
                      ref={(el) => {
                        mobileNodeRefs.current[index] = el;
                      }}
                      data-tree-mobile-node={`mobile-node-${index}`}
                      data-tree-active="false"
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 -left-[26px] size-3 -translate-y-1/2 rounded-full border-2 border-obsidian bg-canvas transition-[background-color,border-color,box-shadow,transform] duration-200 motion-reduce:transition-none sm:-left-[30px] lg:hidden"
                    />

                    <article
                      ref={(el) => {
                        cardRefs.current[index] = el;
                      }}
                      data-tree-card={id}
                      data-tree-active="false"
                      data-cursor-label="VIEW"
                      className="relative flex h-full flex-col gap-2.5 rounded-2xl border border-ice bg-canvas p-4 shadow-sm transition-[border-color,box-shadow,background-color] duration-250 ease-out motion-reduce:transition-none"
                    >
                      <span
                        data-tree-icon="true"
                        aria-hidden="true"
                        className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-ice bg-surface-subtle text-obsidian transition-colors duration-200 motion-reduce:transition-none"
                      >
                        <Icon className="size-4" strokeWidth={1.7} aria-hidden="true" />
                      </span>
                      <h3 className="font-display text-sm leading-snug font-bold text-obsidian">
                        {title}
                      </h3>
                      <p className="text-sm leading-relaxed text-ink-muted">{description}</p>
                    </article>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
