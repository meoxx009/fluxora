"use client";

import { DrawPath, Reveal, Stagger, StaggerItem } from "@/components/motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { PROBLEM_POINTS } from "@/content/landing";

export function ProblemSection() {
  return (
    <section aria-labelledby="problem-heading" className="bg-canvas py-16 md:py-24">
      <div className="container-marketing flex flex-col gap-12">
        <Reveal className="mx-auto flex max-w-2xl flex-col items-center gap-3 text-center">
          <p className="type-label text-ink-muted">The problem</p>
          <h2 id="problem-heading" className="type-h2 text-obsidian">
            Five blind spots that drain first-time launch budgets
          </h2>
          <p className="type-body text-ink-muted">
            Most tools help you launch a store or write a deck. Very few stop you from committing
            capital before these five checks are clear.
          </p>
        </Reveal>

        {/* Animated SVG tree-flow diagram */}
        <div className="flex flex-col items-center">
          <Reveal>
            <div className="inline-flex items-center gap-2.5 rounded-full border border-obsidian bg-obsidian px-6 py-3 shadow-sm">
              <span aria-hidden="true" className="size-2 rounded-full bg-lime" />
              <span className="type-label text-canvas">Launching without validation</span>
            </div>
          </Reveal>

          {/* Desktop 5-branch animated SVG elbow connectors */}
          <svg
            viewBox="0 0 1100 68"
            fill="none"
            aria-hidden="true"
            className="hidden h-17 w-full max-w-[1100px] text-ink-muted lg:block"
          >
            <DrawPath d="M550 0 V28" strokeWidth={1.5} duration={0.35} />
            <DrawPath d="M550 28 H110 V68" strokeWidth={1.5} delay={0.12} duration={0.55} />
            <DrawPath d="M550 28 H330 V68" strokeWidth={1.5} delay={0.16} duration={0.45} />
            <DrawPath d="M550 28 V68" strokeWidth={1.5} delay={0.2} duration={0.35} />
            <DrawPath d="M550 28 H770 V68" strokeWidth={1.5} delay={0.16} duration={0.45} />
            <DrawPath d="M550 28 H990 V68" strokeWidth={1.5} delay={0.12} duration={0.55} />
            {[110, 330, 550, 770, 990].map((cx) => (
              <circle key={cx} cx={cx} cy="64" r="3.5" fill="currentColor" />
            ))}
          </svg>

          {/* Mobile / tablet vertical stem */}
          <svg
            viewBox="0 0 16 40"
            fill="none"
            aria-hidden="true"
            className="h-10 w-4 text-ink-muted lg:hidden"
          >
            <DrawPath d="M8 0 V36" strokeWidth={1.5} duration={0.35} />
            <circle cx="8" cy="36" r="3.5" fill="currentColor" />
          </svg>

          <Stagger className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {PROBLEM_POINTS.map(({ id, title, shortLabel, description, Icon }) => (
              <StaggerItem key={id}>
                <Card
                  variant="interactive"
                  className="flex h-full flex-col border-ice bg-canvas"
                  data-cursor-label="VIEW"
                >
                  <CardHeader className="gap-3 p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-powder/45 text-obsidian">
                        <Icon className="size-4" strokeWidth={1.6} aria-hidden="true" />
                      </span>
                      <span className="type-label text-[10px] text-ink-muted">{shortLabel}</span>
                    </div>
                    <CardTitle className="font-display text-base font-semibold text-obsidian">
                      {title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="px-5 pt-0 pb-5">
                    <p className="type-small text-ink-muted">{description}</p>
                  </CardContent>
                </Card>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </div>
    </section>
  );
}
