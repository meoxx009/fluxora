"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Reveal } from "@/components/motion";
import { Button } from "@/components/ui";

export function FinalCtaSection() {
  return (
    <section
      aria-labelledby="final-cta-heading"
      className="border-t border-ice bg-canvas py-16 md:py-24"
    >
      <div className="container-marketing">
        <Reveal>
          <div
            data-cursor-theme="dark"
            className="relative isolate overflow-hidden rounded-3xl border border-obsidian bg-obsidian px-6 py-14 text-canvas shadow-lg sm:px-12 md:py-18"
          >
            <svg
              viewBox="0 0 380 380"
              fill="none"
              aria-hidden="true"
              focusable="false"
              className="animate-orbit-slow pointer-events-none absolute -top-24 -right-24 z-0 h-80 w-80 text-powder opacity-20"
            >
              <circle cx="190" cy="190" r="176" stroke="currentColor" strokeWidth="1" />
              <circle
                cx="190"
                cy="190"
                r="134"
                stroke="currentColor"
                strokeWidth="1"
                strokeDasharray="6 8"
              />
              <circle cx="190" cy="190" r="92" stroke="currentColor" strokeWidth="1" />
            </svg>

            <div className="relative z-10 flex max-w-2xl flex-col items-start gap-5">
              <p className="type-label inline-flex items-center gap-2 text-lime">
                <span aria-hidden="true" className="size-2 rounded-full bg-lime" />
                Ready when you are
              </p>
              <h2 id="final-cta-heading" className="type-h1 text-canvas">
                Test the numbers before you spend a rupee.
              </h2>
              <p className="type-body-lg text-canvas/85">
                Sign in to save your ideas, inspect profit ranges, and keep compliance steps
                organized in one calm workspace.
              </p>
              <div className="mt-2 flex flex-col gap-3 sm:flex-row">
                <Button
                  asChild
                  variant="accent"
                  size="lg"
                  className="focus-visible:outline-canvas"
                  data-cursor-label="OPEN"
                >
                  <Link href="/login">
                    Sign in
                    <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="secondary"
                  size="lg"
                  className="focus-visible:outline-canvas"
                >
                  <Link href="/signup">Create account</Link>
                </Button>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
