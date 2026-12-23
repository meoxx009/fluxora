"use client";

import { DrawPath, Reveal, Stagger, StaggerItem } from "@/components/motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { WORKFLOW_STEPS } from "@/content/landing";

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="scroll-mt-20 bg-linen py-16 md:py-24"
    >
      <div className="container-marketing flex flex-col gap-12">
        <Reveal className="flex max-w-2xl flex-col gap-3">
          <p className="type-label text-ink-muted">How it works</p>
          <h2 id="how-it-works-heading" className="type-h2 text-ink">
            One calm decision flow before you spend
          </h2>
          <p className="type-body text-ink-muted">
            Move from a rough idea to tested unit economics, risk ranges, and launch steps in one
            connected path.
          </p>
        </Reveal>

        {/* Tree-flow root node + animated elbow connectors */}
        <div className="flex flex-col items-center">
          <Reveal>
            <div className="inline-flex items-center rounded-full bg-ink px-6 py-3 shadow-sm">
              <span className="type-label text-linen">Your idea · ₹50K–₹5L budget</span>
            </div>
          </Reveal>

          {/* Desktop SVG tree-flow connectors */}
          <svg
            viewBox="0 0 960 64"
            fill="none"
            aria-hidden="true"
            className="hidden h-16 w-full max-w-5xl text-ink-muted md:block"
          >
            <DrawPath d="M480 0 V28" strokeWidth={1.75} duration={0.4} />
            <DrawPath d="M480 28 H160 V64" strokeWidth={1.75} delay={0.18} duration={0.55} />
            <DrawPath d="M480 28 V64" strokeWidth={1.75} delay={0.22} duration={0.4} />
            <DrawPath d="M480 28 H800 V64" strokeWidth={1.75} delay={0.18} duration={0.55} />
            <circle cx="160" cy="60" r="4" fill="currentColor" />
            <circle cx="480" cy="60" r="4" fill="currentColor" />
            <circle cx="800" cy="60" r="4" fill="currentColor" />
          </svg>

          {/* Mobile vertical connector */}
          <svg
            viewBox="0 0 16 40"
            fill="none"
            aria-hidden="true"
            className="h-10 w-4 text-ink-muted md:hidden"
          >
            <DrawPath d="M8 0 V36" strokeWidth={1.75} duration={0.4} />
            <circle cx="8" cy="36" r="3.5" fill="currentColor" />
          </svg>

          <Stagger className="grid w-full grid-cols-1 gap-6 md:grid-cols-3">
            {WORKFLOW_STEPS.map((step, index) => (
              <StaggerItem key={step.number} className="relative flex flex-col">
                <Card
                  variant={index === 2 ? "warm" : "basic"}
                  className="h-full border-ice shadow-sm"
                >
                  <CardHeader className="gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="type-numeric inline-flex size-9 items-center justify-center rounded-full bg-powder text-sm text-ink">
                        {step.number}
                      </span>
                      <span className="type-label text-ink-muted">{step.module}</span>
                    </div>
                    <CardTitle className="font-display text-xl">{step.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="type-small text-ink-muted">{step.description}</p>
                  </CardContent>
                </Card>

                {index < WORKFLOW_STEPS.length - 1 && (
                  <svg
                    viewBox="0 0 16 28"
                    fill="none"
                    aria-hidden="true"
                    className="mx-auto h-7 w-4 text-ink-muted md:hidden"
                  >
                    <DrawPath d="M8 0 V24" strokeWidth={1.5} duration={0.3} />
                    <circle cx="8" cy="24" r="3" fill="currentColor" />
                  </svg>
                )}
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </div>
    </section>
  );
}
