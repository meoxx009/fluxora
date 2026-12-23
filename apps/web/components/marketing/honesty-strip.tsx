"use client";

import { ShieldCheck } from "lucide-react";

import { Reveal } from "@/components/motion";
import { ProvenanceBadge } from "@/components/ui";

export function HonestyStrip() {
  return (
    <section
      aria-label="Honesty and data provenance commitment"
      className="border-y border-ice bg-linen py-10 md:py-12"
    >
      <div className="container-marketing">
        <Reveal className="flex flex-col gap-5 rounded-xl border border-card-border bg-surface p-6 shadow-sm lg:flex-row lg:items-center lg:justify-between lg:gap-8">
          <div className="flex items-start gap-3.5">
            <span className="mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-powder text-ink">
              <ShieldCheck className="size-5" strokeWidth={1.5} aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-1">
              <p className="font-display text-base font-semibold text-ink">
                Estimates, not guarantees. Legal info is guidance, not advice.
              </p>
              <p className="type-small text-ink-muted">
                Data is labelled live / cached / sample / assumption.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pl-13 lg:shrink-0 lg:pl-0">
            <ProvenanceBadge provenance="live" />
            <ProvenanceBadge provenance="cached" />
            <ProvenanceBadge provenance="sample" />
            <ProvenanceBadge provenance="assumption" />
          </div>
        </Reveal>
      </div>
    </section>
  );
}
