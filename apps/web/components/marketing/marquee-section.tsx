"use client";

import { MARQUEE_WORDS } from "@/content/landing";

function MarqueeItems({ decorative = false }: { decorative?: boolean }) {
  return (
    <div aria-hidden={decorative || undefined} className="flex shrink-0 items-center gap-6 pr-6">
      {MARQUEE_WORDS.map((word, index) => (
        <span key={`${word}-${index}`} className="flex shrink-0 items-center gap-6">
          <span className="font-mono-num text-xs font-semibold tracking-[0.14em] whitespace-nowrap text-obsidian sm:text-sm">
            {word}
          </span>
          <span
            aria-hidden="true"
            className={
              index % 3 === 0
                ? "size-1.5 rounded-full bg-lime ring-1 ring-obsidian/40"
                : index % 3 === 1
                  ? "size-1.5 rounded-full bg-powder"
                  : "size-1.5 rounded-full bg-taupe"
            }
          />
        </span>
      ))}
    </div>
  );
}

/**
 * Single-row, calm (~60s cycle) infinite horizontal workflow strip.
 * Static wrapped row under prefers-reduced-motion; pauses on hover/focus.
 */
export function MarqueeSection() {
  return (
    <section
      aria-label="FLUXORA workflow"
      className="marquee-wrapper overflow-hidden border-y border-ice bg-surface-subtle/60 py-3"
    >
      <div className="animate-marquee flex w-max flex-nowrap items-center motion-reduce:mx-auto motion-reduce:w-full motion-reduce:flex-wrap motion-reduce:justify-center motion-reduce:gap-y-2 motion-reduce:px-4">
        <MarqueeItems />
        <MarqueeItems decorative />
        <MarqueeItems decorative />
        <MarqueeItems decorative />
      </div>
    </section>
  );
}
