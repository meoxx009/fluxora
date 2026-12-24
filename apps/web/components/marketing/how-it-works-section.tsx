"use client";

import { Reveal, Stagger, StaggerItem } from "@/components/motion";
import { WORKFLOW_STAGES } from "@/content/landing";

/**
 * Simplified 3-stage editorial How-It-Works storytelling section.
 * Replaces the repetitive 6-module stepper without removing any app modules.
 */
export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="scroll-mt-24 border-t border-ice bg-canvas py-16 md:py-24"
    >
      <div className="container-marketing flex flex-col gap-10">
        <Reveal className="flex max-w-2xl flex-col gap-2.5">
          <p className="type-label text-ink-muted">How it works</p>
          <h2 id="how-it-works-heading" className="type-h2 text-obsidian">
            Three calm stages before you spend a rupee
          </h2>
          <p className="type-body text-ink-muted">
            A focused decision sequence that keeps assumptions explicit and numbers consistent from
            start to finish.
          </p>
        </Reveal>

        <Stagger className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {WORKFLOW_STAGES.map(({ number, title, summary, detail, Icon }) => (
            <StaggerItem key={number}>
              <article
                data-cursor-label="VIEW"
                className="group flex h-full flex-col gap-4 rounded-2xl border border-ice bg-canvas p-6 shadow-sm transition-[border-color,transform,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:border-card-border-strong hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="type-numeric inline-flex size-9 items-center justify-center rounded-full bg-obsidian text-xs font-bold text-lime">
                    {number}
                  </span>
                  <span className="inline-flex size-9 items-center justify-center rounded-xl bg-surface-subtle text-obsidian transition-colors group-hover:bg-powder/45">
                    <Icon className="size-4" strokeWidth={1.7} aria-hidden="true" />
                  </span>
                </div>

                <div className="flex flex-col gap-1.5">
                  <h3 className="font-display text-xl font-bold text-obsidian">{title}</h3>
                  <p className="text-sm font-medium text-ink">{summary}</p>
                </div>

                <p className="text-sm leading-relaxed text-ink-muted">{detail}</p>
              </article>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
}
