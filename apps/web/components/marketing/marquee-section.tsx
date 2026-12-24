"use client";

import { MARQUEE_WORDS } from "@/content/landing";

export function MarqueeSection() {
  const track = [...MARQUEE_WORDS, ...MARQUEE_WORDS, ...MARQUEE_WORDS, ...MARQUEE_WORDS];

  return (
    <section
      aria-label="FLUXORA decision workflow sequence"
      className="marquee-wrapper overflow-hidden border-y border-ice bg-canvas py-5"
    >
      <div className="animate-marquee flex w-max items-center gap-8 motion-reduce:mx-auto motion-reduce:w-full motion-reduce:flex-wrap motion-reduce:justify-center motion-reduce:gap-x-6 motion-reduce:gap-y-2 motion-reduce:px-4">
        {track.map((word, index) => (
          <div key={`${word}-${index}`} className="flex shrink-0 items-center gap-8">
            <span className="font-display text-lg font-bold tracking-[0.14em] text-obsidian sm:text-xl">
              {word}
            </span>
            <span
              aria-hidden="true"
              className={
                index % 3 === 0
                  ? "size-2 rounded-full bg-lime ring-1 ring-obsidian/40"
                  : index % 3 === 1
                    ? "size-2 rounded-full bg-powder"
                    : "size-2 rounded-full bg-taupe"
              }
            />
          </div>
        ))}
      </div>
    </section>
  );
}
