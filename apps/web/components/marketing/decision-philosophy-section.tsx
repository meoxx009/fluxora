"use client";

import { Reveal, Stagger, StaggerItem } from "@/components/motion";
import { PHILOSOPHY_STAGES } from "@/content/landing";

/**
 * Editorial decision-philosophy section replacing the landing Simulator Preview.
 * Pure typographic horizontal flow — zero sliders, zero Bento grid duplication.
 */
export function DecisionPhilosophySection() {
  return (
    <section
      aria-labelledby="philosophy-heading"
      className="relative overflow-clip border-t border-ice bg-canvas py-16 md:py-24"
    >
      {/* Subtle circular background motif echoing the hero orbital rings */}
      <svg
        viewBox="0 0 360 360"
        fill="none"
        aria-hidden="true"
        className="animate-orbit-slow pointer-events-none absolute -top-24 -right-24 h-72 w-72 text-ice opacity-60"
        style={{ animationDuration: "46s" }}
      >
        <circle
          cx="180"
          cy="180"
          r="168"
          stroke="currentColor"
          strokeWidth="1"
          strokeDasharray="5 9"
        />
        <circle cx="180" cy="180" r="120" stroke="currentColor" strokeWidth="1" />
      </svg>

      <div className="container-marketing relative z-10 flex flex-col gap-10">
        <Reveal className="flex max-w-2xl flex-col gap-2.5">
          <p className="type-label text-ink-muted">The mindset</p>
          <h2 id="philosophy-heading" className="type-h2 text-obsidian">
            From Guesswork to a Clear Decision
          </h2>
        </Reveal>

        <div className="relative">
          {/* Fine connecting line across the three desktop stages */}
          <div
            aria-hidden="true"
            className="absolute top-[18px] right-8 left-8 hidden h-px bg-ice md:block"
          />

          <Stagger className="relative grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-10">
            {PHILOSOPHY_STAGES.map((stage, index) => (
              <StaggerItem key={stage.number}>
                <div className="flex flex-col gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      className={
                        index === 1
                          ? "type-numeric inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-obsidian bg-lime text-xs font-bold text-obsidian"
                          : "type-numeric inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-obsidian bg-canvas text-xs font-bold text-obsidian"
                      }
                    >
                      {stage.number}
                    </span>
                    <span className="bg-canvas pr-3 font-mono-num text-xs font-bold tracking-[0.12em] text-obsidian">
                      {stage.label}
                    </span>
                  </div>
                  <p className="font-display text-xl leading-snug font-semibold text-obsidian">
                    {stage.description}
                  </p>
                </div>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </div>
    </section>
  );
}
