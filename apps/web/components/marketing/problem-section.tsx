"use client";

import * as React from "react";
import { useAnimationFrame } from "motion/react";

import { DrawPath, Reveal } from "@/components/motion";
import { useHydratedReducedMotion } from "@/components/motion/use-hydrated-reduced-motion";
import { PROBLEM_POINTS } from "@/content/landing";
import { cn } from "@/lib/utils";

const CYCLE_MS = 10500; // ~10.5s calm circulation loop

interface Waypoint {
  x: number;
  y: number;
  /** Which card index (0–4) lights up when the dot pauses/arrives here. */
  node?: number;
}

// Circulation waypoints in normalized 1000 x 80 desktop tree coordinates
const WAYPOINTS: readonly Waypoint[] = [
  { x: 500, y: 0 },
  { x: 500, y: 36 },
  { x: 100, y: 36 },
  { x: 100, y: 74, node: 0 },
  { x: 100, y: 74, node: 0 }, // brief dwell at Market Research
  { x: 100, y: 36 },
  { x: 300, y: 36 },
  { x: 300, y: 74, node: 1 },
  { x: 300, y: 74, node: 1 }, // brief dwell at Financial Planning
  { x: 300, y: 36 },
  { x: 500, y: 36 },
  { x: 500, y: 74, node: 2 },
  { x: 500, y: 74, node: 2 }, // brief dwell at Risk Analysis
  { x: 500, y: 36 },
  { x: 700, y: 36 },
  { x: 700, y: 74, node: 3 },
  { x: 700, y: 74, node: 3 }, // brief dwell at Supplier Research
  { x: 700, y: 36 },
  { x: 900, y: 36 },
  { x: 900, y: 74, node: 4 },
  { x: 900, y: 74, node: 4 }, // brief dwell at Legal Preparation
  { x: 900, y: 36 },
  { x: 500, y: 36 },
  { x: 500, y: 0 },
];

// Precompute cumulative segment lengths (with small dwell weight for card pauses)
const SEGMENT_WEIGHTS: number[] = [];
let TOTAL_WEIGHT = 0;
for (let i = 0; i < WAYPOINTS.length - 1; i += 1) {
  const a = WAYPOINTS[i]!;
  const b = WAYPOINTS[i + 1]!;
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const w = dist === 0 ? 180 : dist; // dwell duration at each destination node
  SEGMENT_WEIGHTS.push(w);
  TOTAL_WEIGHT += w;
}

function sampleTreePoint(progress: number): { x: number; y: number; activeNode: number | null } {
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
      if (a.node !== undefined && t < 0.7) activeNode = a.node;
      else if (b.node !== undefined && t > 0.35) activeNode = b.node;
      return { x, y, activeNode };
    }
    acc += w;
  }
  return { x: 500, y: 0, activeNode: null };
}

const NODE_XS = [100, 300, 500, 700, 900] as const;

export function ProblemSection() {
  const prefersReduced = useHydratedReducedMotion();
  const sectionRef = React.useRef<HTMLElement>(null);
  const dotRef = React.useRef<HTMLSpanElement>(null);
  const elapsedRef = React.useRef(0);
  const [inView, setInView] = React.useState(false);
  const [activeNode, setActiveNode] = React.useState<number | null>(null);

  React.useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => setInView(entries[0]?.isIntersecting ?? false),
      { threshold: 0.12 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Single Neon Lime travelling dot driven smoothly via Motion's shared animation loop
  useAnimationFrame((_, delta) => {
    if (prefersReduced || !inView) return;
    elapsedRef.current = (elapsedRef.current + delta) % CYCLE_MS;
    const progress = elapsedRef.current / CYCLE_MS;
    const pt = sampleTreePoint(progress);

    if (dotRef.current) {
      dotRef.current.style.left = `${(pt.x / 1000) * 100}%`;
      dotRef.current.style.top = `${(pt.y / 80) * 100}%`;
    }
    if (pt.activeNode !== activeNode) {
      setActiveNode(pt.activeNode);
    }
  });

  // Reset active highlight when reduced-motion turns on
  const shownActive = prefersReduced ? null : activeNode;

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
          {/* Root dark pill */}
          <Reveal>
            <div className="inline-flex items-center gap-2.5 rounded-full border border-obsidian bg-obsidian px-6 py-2.5 shadow-sm">
              <span aria-hidden="true" className="size-2 rounded-full bg-lime" />
              <span className="type-label text-canvas">Launching without validation</span>
            </div>
          </Reveal>

          {/* Desktop SVG 5-branch tree + ONE prominent Neon Lime travelling dot */}
          <div className="relative hidden h-20 w-full lg:block" data-tree-animation="desktop">
            <svg
              viewBox="0 0 1000 80"
              fill="none"
              preserveAspectRatio="none"
              aria-hidden="true"
              className="h-full w-full text-obsidian"
            >
              <DrawPath d="M500 0 V36" strokeWidth={1.6} duration={0.35} />
              <DrawPath d="M100 36 H900" strokeWidth={1.6} delay={0.12} duration={0.5} />
              {NODE_XS.map((cx, i) => (
                <DrawPath
                  key={cx}
                  d={`M${cx} 36 V74`}
                  strokeWidth={1.6}
                  delay={0.22 + i * 0.05}
                  duration={0.3}
                />
              ))}
            </svg>

            {/* 5 destination nodes aligned strictly with the 5 grid columns (10%, 30%, 50%, 70%, 90%) */}
            {NODE_XS.map((cx, index) => {
              const isActive = shownActive === index;
              return (
                <span
                  key={cx}
                  aria-hidden="true"
                  style={{ left: `${(cx / 1000) * 100}%`, top: "92.5%" }}
                  className={cn(
                    "absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 transition-[background-color,border-color,box-shadow,transform] duration-200 motion-reduce:transition-none",
                    isActive
                      ? "scale-125 border-obsidian bg-lime shadow-[0_0_0_5px_rgba(205,242,43,0.45)]"
                      : "border-obsidian bg-canvas",
                  )}
                />
              );
            })}

            {/* THE single travelling Neon Lime dot */}
            {!prefersReduced && (
              <span
                ref={dotRef}
                data-tree-dot="true"
                aria-hidden="true"
                style={{ left: "50%", top: "0%" }}
                className="pointer-events-none absolute z-10 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-obsidian bg-lime shadow-[0_0_10px_rgba(205,242,43,0.9)]"
              />
            )}
          </div>

          {/* Mobile / tablet vertical stem */}
          <svg
            viewBox="0 0 16 32"
            fill="none"
            aria-hidden="true"
            className="h-8 w-4 text-obsidian lg:hidden"
          >
            <line x1="8" y1="0" x2="8" y2="30" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="8" cy="28" r="3" fill="currentColor" />
          </svg>

          {/* 5 compact evenly-aligned cards */}
          <div className="relative grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:gap-4">
            {PROBLEM_POINTS.map(({ id, title, description, Icon }, index) => {
              const isActive = shownActive === index;
              return (
                <article
                  key={id}
                  data-tree-card={id}
                  data-tree-active={isActive ? "true" : "false"}
                  data-cursor-label="VIEW"
                  className={cn(
                    "relative flex h-full flex-col gap-2.5 rounded-2xl border p-4 transition-[border-color,box-shadow,background-color] duration-250 ease-out motion-reduce:transition-none",
                    isActive
                      ? "border-obsidian bg-canvas shadow-[0_0_0_2px_rgba(205,242,43,0.55),0_8px_24px_rgba(8,9,11,0.08)]"
                      : "border-ice bg-canvas shadow-sm",
                  )}
                >
                  {/* Mobile vertical node indicator dot */}
                  <span
                    aria-hidden="true"
                    className={cn(
                      "inline-flex size-8 shrink-0 items-center justify-center rounded-lg border transition-colors duration-200 motion-reduce:transition-none",
                      isActive
                        ? "border-obsidian bg-lime text-obsidian"
                        : "border-ice bg-surface-subtle text-obsidian",
                    )}
                  >
                    <Icon className="size-4" strokeWidth={1.7} aria-hidden="true" />
                  </span>
                  <h3 className="font-display text-sm leading-snug font-bold text-obsidian">
                    {title}
                  </h3>
                  <p className="text-sm leading-relaxed text-ink-muted">{description}</p>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
