"use client";

import { Reveal, Stagger, StaggerItem } from "@/components/motion";
import { Card, CardContent, CardHeader, CardTitle, ProvenanceBadge } from "@/components/ui";
import { TRUST_PILLARS } from "@/content/landing";

export function HonestyStrip() {
  return (
    <section
      aria-labelledby="trust-heading"
      className="border-t border-ice bg-canvas py-16 md:py-24"
    >
      <div className="container-marketing flex flex-col gap-10">
        <Reveal className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div className="flex max-w-2xl flex-col gap-3">
            <p className="type-label text-ink-muted">Trust &amp; data integrity</p>
            <h2 id="trust-heading" className="type-h2 text-obsidian">
              Built for honesty before hype
            </h2>
            <p className="type-body text-ink-muted">
              No fake testimonials, no invented stats, no guaranteed-profit promises. Every data
              point states where it came from.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
            <ProvenanceBadge provenance="live" />
            <ProvenanceBadge provenance="cached" />
            <ProvenanceBadge provenance="sample" />
            <ProvenanceBadge provenance="assumption" />
          </div>
        </Reveal>

        <Stagger className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST_PILLARS.map(({ title, description, Icon }) => (
            <StaggerItem key={title}>
              <Card className="h-full rounded-2xl border-ice bg-canvas">
                <CardHeader className="gap-3 p-5">
                  <span className="inline-flex size-10 items-center justify-center rounded-xl bg-powder/45 text-obsidian">
                    <Icon className="size-5" strokeWidth={1.6} aria-hidden="true" />
                  </span>
                  <CardTitle className="font-display text-base font-bold text-obsidian">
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
    </section>
  );
}
