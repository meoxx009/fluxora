"use client";

import { Reveal, Stagger, StaggerItem } from "@/components/motion";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { MVP_MODULES } from "@/content/landing";

export function ModulesSection() {
  return (
    <section
      id="modules"
      aria-labelledby="modules-heading"
      className="scroll-mt-20 border-t border-ice bg-cotton py-16 md:py-24"
    >
      <div className="container-marketing flex flex-col gap-10">
        <Reveal className="flex max-w-2xl flex-col gap-3">
          <p className="type-label text-ink-muted">Six MVP modules</p>
          <h2 id="modules-heading" className="type-h2 text-ink">
            Everything needed to decide — nothing bloated
          </h2>
          <p className="type-body text-ink-muted">
            Built as a focused decision layer around two hero tools: Opportunity Radar Lite and the
            Decision Simulator.
          </p>
        </Reveal>

        <Stagger className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {MVP_MODULES.map(({ id, title, description, tag, hero, Icon }) => (
            <StaggerItem key={id}>
              <Card
                variant="interactive"
                className={
                  hero
                    ? "flex h-full flex-col border-powder bg-surface shadow-sm"
                    : "flex h-full flex-col border-ice bg-surface shadow-sm"
                }
              >
                <CardHeader className="gap-4">
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className={
                        hero
                          ? "inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-powder text-ink"
                          : "inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-ice text-ink"
                      }
                    >
                      <Icon className="size-5" strokeWidth={1.5} aria-hidden="true" />
                    </span>
                    <Badge variant={hero ? "powder" : "neutral"}>{tag}</Badge>
                  </div>
                  <CardTitle className="font-display text-xl">{title}</CardTitle>
                </CardHeader>
                <CardContent className="mt-auto">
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
