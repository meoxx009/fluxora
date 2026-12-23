"use client";

import { Reveal, Stagger, StaggerItem } from "@/components/motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { PROBLEM_POINTS } from "@/content/landing";

export function ProblemSection() {
  return (
    <section
      aria-labelledby="problem-heading"
      className="border-y border-ice bg-cotton py-16 md:py-24"
    >
      <div className="container-marketing flex flex-col gap-10">
        <Reveal className="flex max-w-2xl flex-col gap-3">
          <p className="type-label text-ink-muted">The problem</p>
          <h2 id="problem-heading" className="type-h2 text-ink">
            Why first-time founders burn their launch budget early
          </h2>
          <p className="type-body text-ink-muted">
            Most tools help you build a store or write a pitch deck. Very few help you test whether
            the idea makes financial sense first.
          </p>
        </Reveal>

        <Stagger className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {PROBLEM_POINTS.map(({ title, description, Icon }) => (
            <StaggerItem key={title}>
              <Card className="h-full border-ice bg-surface shadow-sm">
                <CardHeader className="gap-4">
                  <span className="inline-flex size-10 items-center justify-center rounded-full bg-powder text-ink">
                    <Icon className="size-5" strokeWidth={1.5} aria-hidden="true" />
                  </span>
                  <CardTitle className="font-display text-xl">{title}</CardTitle>
                </CardHeader>
                <CardContent>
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
