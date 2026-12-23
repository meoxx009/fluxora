"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Reveal } from "@/components/motion";
import { Button } from "@/components/ui";

export function FinalCtaSection() {
  return (
    <section aria-labelledby="final-cta-heading" className="bg-linen pb-16 md:pb-24">
      <div className="container-marketing">
        <Reveal>
          <div className="relative isolate overflow-hidden rounded-xl bg-ink px-6 py-14 text-linen shadow-lg sm:px-12 md:py-20">
            <svg
              viewBox="0 0 360 360"
              fill="none"
              aria-hidden="true"
              focusable="false"
              className="animate-orbit pointer-events-none absolute -top-24 -right-24 z-0 h-80 w-80 text-powder opacity-15"
            >
              <circle cx="180" cy="180" r="168" stroke="currentColor" strokeWidth="1" />
              <circle
                cx="180"
                cy="180"
                r="128"
                stroke="currentColor"
                strokeWidth="1"
                strokeDasharray="6 8"
              />
              <circle cx="180" cy="180" r="88" stroke="currentColor" strokeWidth="1" />
            </svg>

            <div className="relative z-10 flex max-w-2xl flex-col items-start gap-5">
              <p className="type-label text-powder">Start with the sample walkthrough</p>
              <h2 id="final-cta-heading" className="type-h1 text-linen">
                Test the numbers before you spend a rupee.
              </h2>
              <p className="type-body-lg text-linen/80">
                Explore the Jaipur perfume example (₹2,00,000 budget) with zero account required.
              </p>
              <Button
                asChild
                variant="secondary"
                size="lg"
                className="mt-2 focus-visible:outline-linen"
              >
                <Link href="/demo">
                  Try the demo
                  <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
