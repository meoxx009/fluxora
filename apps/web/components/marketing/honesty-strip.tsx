"use client";

import { Reveal, Stagger, StaggerItem } from "@/components/motion";
import { ProvenanceBadge } from "@/components/ui";
import { TRUST_PILLARS } from "@/content/landing";
import { cn } from "@/lib/utils";

export function HonestyStrip() {
  return (
    <section
      id="why-fluxora"
      aria-labelledby="trust-heading"
      className="scroll-mt-24 border-t border-ice bg-canvas py-14 md:py-20"
    >
      <div className="container-marketing flex flex-col gap-8">
        <Reveal className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="flex max-w-2xl flex-col gap-2">
            <p className="type-label text-ink-muted">Why FLUXORA · Trust &amp; Data Integrity</p>
            <h2 id="trust-heading" className="type-h2 text-obsidian">
              Built for honesty before hype
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
            <ProvenanceBadge provenance="live" />
            <ProvenanceBadge provenance="cached" />
            <ProvenanceBadge provenance="sample" />
            <ProvenanceBadge provenance="assumption" />
          </div>
        </Reveal>

        <Stagger className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST_PILLARS.map(({ id, title, description, toneClass, Icon }) => (
            <StaggerItem key={id}>
              <article
                data-cursor-label="VIEW"
                className={cn(
                  "flex h-full flex-col gap-2.5 rounded-2xl border border-card-border p-4 transition-[transform,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-card-border-strong motion-reduce:transition-none motion-reduce:hover:translate-y-0",
                  toneClass,
                )}
              >
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-card-border bg-canvas text-obsidian">
                    <Icon className="size-4" strokeWidth={1.7} aria-hidden="true" />
                  </span>
                  <h3 className="font-display text-sm leading-snug font-bold text-obsidian">
                    {title}
                  </h3>
                </div>
                <p className="text-sm leading-relaxed text-ink">{description}</p>
              </article>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
}
