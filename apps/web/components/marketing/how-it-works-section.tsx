"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check } from "lucide-react";

import { Reveal } from "@/components/motion";
import { useHydratedReducedMotion } from "@/components/motion/use-hydrated-reduced-motion";
import { Badge, Button, Card, CardContent, CardHeader } from "@/components/ui";
import { WORKFLOW_STEPS } from "@/content/landing";
import { cn } from "@/lib/utils";

export function HowItWorksSection() {
  const prefersReduced = useHydratedReducedMotion();
  const [activeIndex, setActiveIndex] = React.useState(0);
  const stepRefs = React.useRef<Array<HTMLButtonElement | null>>([]);

  React.useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const elements = stepRefs.current.filter((el): el is HTMLButtonElement => Boolean(el));
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const best = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!best) return;
        const idx = Number(best.target.getAttribute("data-step-index"));
        if (!Number.isNaN(idx)) {
          setActiveIndex(idx);
        }
      },
      { rootMargin: "-35% 0px -45% 0px", threshold: [0.25, 0.5, 0.8] },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const currentStep = WORKFLOW_STEPS[activeIndex] ?? WORKFLOW_STEPS[0]!;
  const ActiveIcon = currentStep.Icon;

  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="scroll-mt-24 border-t border-ice bg-canvas py-16 md:py-24"
    >
      <div className="container-marketing flex flex-col gap-12">
        <Reveal className="flex max-w-2xl flex-col gap-3">
          <p className="type-label text-ink-muted">How it works</p>
          <h2 id="how-it-works-heading" className="type-h2 text-obsidian">
            Six calm steps from rough idea to decision-ready Blueprint
          </h2>
          <p className="type-body text-ink-muted">
            Scroll through or select any step to inspect how each FLUXORA module connects without
            recomputing math or inventing facts.
          </p>
        </Reveal>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start lg:gap-10">
          {/* Left stepper list */}
          <div className="flex flex-col gap-2 lg:col-span-6">
            {WORKFLOW_STEPS.map((step, index) => {
              const isActive = index === activeIndex;
              return (
                <button
                  key={step.number}
                  type="button"
                  ref={(el) => {
                    stepRefs.current[index] = el;
                  }}
                  data-step-index={index}
                  onClick={() => setActiveIndex(index)}
                  aria-current={isActive ? "step" : undefined}
                  className={cn(
                    "group flex w-full cursor-pointer items-start gap-4 rounded-2xl border p-4 text-left transition-[background-color,border-color,box-shadow] duration-200 ease-out motion-reduce:transition-none sm:p-5",
                    isActive
                      ? "border-obsidian bg-canvas shadow-md"
                      : "border-ice bg-canvas hover:border-card-border-strong hover:bg-surface-subtle",
                  )}
                >
                  <span
                    className={cn(
                      "type-numeric mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-full text-xs transition-colors duration-200 motion-reduce:transition-none",
                      isActive ? "bg-obsidian text-lime" : "bg-surface-subtle text-ink-muted",
                    )}
                  >
                    {step.number}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-lg font-semibold text-obsidian">
                        {step.title}
                      </span>
                      <span className="type-label text-[10px] text-ink-muted">{step.module}</span>
                    </div>
                    <p className="type-small text-ink-muted">{step.description}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right sticky changing product preview */}
          <div className="lg:sticky lg:top-24 lg:col-span-6">
            <Card
              variant="dark"
              className="overflow-hidden rounded-2xl border-obsidian bg-obsidian text-canvas shadow-lg"
              data-cursor-label="EXPLORE"
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentStep.number}
                  initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -10 }}
                  transition={{ duration: prefersReduced ? 0.01 : 0.28, ease: [0.22, 1, 0.36, 1] }}
                >
                  <CardHeader className="gap-4 border-b border-canvas/10 pb-6">
                    <div className="flex items-center justify-between gap-3">
                      <Badge variant="lime">{currentStep.previewEyebrow}</Badge>
                      <span className="inline-flex size-10 items-center justify-center rounded-full bg-canvas/10 text-powder">
                        <ActiveIcon className="size-5" strokeWidth={1.6} aria-hidden="true" />
                      </span>
                    </div>
                    <h3 className="font-display text-2xl leading-tight font-bold text-canvas sm:text-[1.75rem]">
                      {currentStep.previewTitle}
                    </h3>
                  </CardHeader>

                  <CardContent className="flex flex-col gap-6 pt-6">
                    <ul className="flex flex-col gap-3">
                      {currentStep.previewBullets.map((bullet) => (
                        <li key={bullet} className="flex items-start gap-3 text-sm text-canvas/85">
                          <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-powder text-obsidian">
                            <Check className="size-3" strokeWidth={2.5} aria-hidden="true" />
                          </span>
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="flex items-center justify-between gap-3 border-t border-canvas/10 pt-5">
                      <span className="type-label text-canvas/65">
                        Step {currentStep.number} of 06
                      </span>
                      <Button asChild variant="secondary" size="sm">
                        <Link href={currentStep.href}>
                          {currentStep.ctaLabel}
                          <ArrowRight className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                        </Link>
                      </Button>
                    </div>
                  </CardContent>
                </motion.div>
              </AnimatePresence>
            </Card>
          </div>
        </div>
      </div>
    </section>
  );
}
