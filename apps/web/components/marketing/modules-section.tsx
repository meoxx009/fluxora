"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { Reveal, Stagger, StaggerItem } from "@/components/motion";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { MVP_MODULES } from "@/content/landing";
import { cn } from "@/lib/utils";

function ModuleMiniPreview({ id }: { id: string }) {
  if (id === "simulator") {
    return (
      <div className="flex flex-col gap-2 rounded-xl border border-ice bg-surface-subtle p-3.5">
        <div className="flex items-center justify-between text-[11px] font-medium text-ink-muted">
          <span className="type-label text-[10px]">P10 → P50 → P90 spread</span>
          <span className="type-numeric text-obsidian">5,000 runs</span>
        </div>
        <div className="flex h-3 w-full overflow-hidden rounded-full border border-ice bg-canvas">
          <div className="h-full w-[38%] bg-taupe/75" />
          <div className="h-full w-[62%] bg-powder" />
        </div>
      </div>
    );
  }
  if (id === "radar") {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-ice bg-surface-subtle p-3">
        <div className="h-2 flex-1 rounded-full bg-powder" />
        <div className="h-2 w-10 rounded-full bg-sky/70" />
        <div className="h-2 w-6 rounded-full bg-sand" />
      </div>
    );
  }
  if (id === "blueprint") {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-ice bg-surface-subtle px-3.5 py-2.5">
        <span className="type-label text-[10px] text-ink-muted">Saved snapshot PDF</span>
        <span className="rounded-full bg-obsidian px-2.5 py-0.5 font-mono-num text-[10px] font-semibold text-lime">
          ₹ READY
        </span>
      </div>
    );
  }
  return null;
}

export function ModulesSection() {
  return (
    <section
      id="modules"
      aria-labelledby="modules-heading"
      className="scroll-mt-24 border-t border-ice bg-canvas py-16 md:py-24"
    >
      <div className="container-marketing flex flex-col gap-10">
        <Reveal className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="flex max-w-2xl flex-col gap-3">
            <p className="type-label text-ink-muted">Six MVP modules</p>
            <h2 id="modules-heading" className="type-h2 text-obsidian">
              Everything needed to decide — nothing bloated
            </h2>
            <p className="type-body text-ink-muted">
              A focused Bento workspace anchored by the Decision Simulator and Opportunity Radar
              Lite.
            </p>
          </div>
          <Link
            href="/demo"
            data-cursor-label="OPEN"
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 text-sm font-semibold text-obsidian underline-offset-4 hover:underline"
          >
            Explore all in /demo
            <ArrowUpRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </Reveal>

        <Stagger className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-12">
          {MVP_MODULES.map(
            ({ id, title, description, tag, href, cursorLabel, hero, span, Icon }) => (
              <StaggerItem
                key={id}
                className={cn(span === "wide" ? "lg:col-span-7" : "lg:col-span-5")}
              >
                <Link href={href} className="group block h-full" data-cursor-label={cursorLabel}>
                  <Card
                    variant="interactive"
                    className={cn(
                      "flex h-full flex-col rounded-2xl",
                      hero ? "border-powder/90 bg-canvas" : "border-ice bg-canvas",
                    )}
                  >
                    <CardHeader className="gap-4">
                      <div className="flex items-center justify-between gap-3">
                        <span
                          className={cn(
                            "inline-flex size-11 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none",
                            id === "simulator"
                              ? "bg-obsidian text-lime"
                              : hero
                                ? "bg-powder/55 text-obsidian"
                                : "bg-surface-subtle text-obsidian ring-1 ring-ice",
                          )}
                        >
                          <Icon className="size-5" strokeWidth={1.6} aria-hidden="true" />
                        </span>
                        <div className="flex items-center gap-2">
                          <Badge
                            variant={id === "simulator" ? "lime" : hero ? "powder" : "neutral"}
                          >
                            {tag}
                          </Badge>
                          <ArrowUpRight
                            className="size-4 text-ink-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-obsidian motion-reduce:transition-none"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </div>
                      </div>
                      <CardTitle className="font-display text-xl font-bold text-obsidian sm:text-2xl">
                        {title}
                      </CardTitle>
                    </CardHeader>

                    <CardContent className="mt-auto flex flex-col gap-4">
                      <p className="type-small text-ink-muted">{description}</p>
                      <ModuleMiniPreview id={id} />
                    </CardContent>
                  </Card>
                </Link>
              </StaggerItem>
            ),
          )}
        </Stagger>
      </div>
    </section>
  );
}
