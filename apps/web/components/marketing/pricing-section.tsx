"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, Check } from "lucide-react";

import { Reveal } from "@/components/motion";
import { useHydratedReducedMotion } from "@/components/motion/use-hydrated-reduced-motion";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { PRICING_TIERS } from "@/content/landing";
import { cn } from "@/lib/utils";

type Audience = "founders" | "incubators";

export function PricingSection() {
  const prefersReduced = useHydratedReducedMotion();
  const [audience, setAudience] = React.useState<Audience>("founders");
  const tiers = PRICING_TIERS[audience];

  return (
    <section
      id="pricing"
      aria-labelledby="pricing-heading"
      className="scroll-mt-24 border-t border-ice bg-canvas py-16 md:py-24"
    >
      <div className="container-marketing flex flex-col gap-10">
        <Reveal className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <div className="flex max-w-2xl flex-col gap-3">
            <p className="type-label text-ink-muted">Pricing status</p>
            <h2 id="pricing-heading" className="type-h2 text-obsidian">
              Free during prototype — commercial pricing TBD
            </h2>
            <p className="type-body text-ink-muted">
              No locked or invented paid plans yet. Explore the full guest demo for free while
              datasets and pilot feedback mature.
            </p>
          </div>

          {/* Animated sliding segmented audience toggle */}
          <div
            role="tablist"
            aria-label="Pricing audience"
            className="inline-flex rounded-full border border-ice bg-surface-subtle p-1"
          >
            {(["founders", "incubators"] as const).map((option) => {
              const isActive = audience === option;
              return (
                <button
                  key={option}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setAudience(option)}
                  className={cn(
                    "relative min-h-9 cursor-pointer rounded-full px-4 text-sm font-medium transition-colors duration-150 motion-reduce:transition-none",
                    isActive ? "text-canvas" : "text-ink-muted hover:text-obsidian",
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId="pricing-audience-pill"
                      transition={
                        prefersReduced
                          ? { duration: 0.01 }
                          : { type: "spring", stiffness: 380, damping: 32 }
                      }
                      className="absolute inset-0 rounded-full bg-obsidian"
                    />
                  )}
                  <span className="relative z-10">
                    {option === "founders" ? "Founders" : "Incubators & E-Cells"}
                  </span>
                </button>
              );
            })}
          </div>
        </Reveal>

        <div
          className={cn(
            "grid grid-cols-1 gap-6",
            tiers.length > 1 ? "md:grid-cols-2" : "mx-auto w-full max-w-xl",
          )}
        >
          {tiers.map((tier) => (
            <Card
              key={tier.id}
              className={cn(
                "flex h-full flex-col rounded-2xl",
                tier.highlight
                  ? "border-obsidian bg-canvas shadow-md"
                  : "border-ice bg-canvas shadow-sm",
              )}
            >
              <CardHeader className="gap-3 border-b border-ice pb-6">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="font-display text-xl font-bold text-obsidian">
                    {tier.name}
                  </CardTitle>
                  <Badge variant={tier.highlight ? "lime" : "neutral"}>{tier.badge}</Badge>
                </div>
                <p className="type-numeric font-display text-4xl font-bold text-obsidian">
                  {tier.priceLabel}
                </p>
                <p className="type-small text-ink-muted">{tier.description}</p>
              </CardHeader>

              <CardContent className="flex flex-1 flex-col gap-6 pt-6">
                <ul className="flex flex-col gap-3">
                  {tier.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5 text-sm text-ink">
                      <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-powder/60 text-obsidian">
                        <Check className="size-3" strokeWidth={2.5} aria-hidden="true" />
                      </span>
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-auto pt-2">
                  <Button
                    asChild
                    variant={tier.highlight ? "primary" : "outline"}
                    size="md"
                    className="w-full"
                    data-cursor-label="OPEN"
                  >
                    <Link href={tier.ctaHref}>
                      {tier.ctaLabel}
                      <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
