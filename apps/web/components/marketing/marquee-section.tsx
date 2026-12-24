"use client";

import * as React from "react";
import { motion } from "motion/react";

import { useHydratedReducedMotion } from "@/components/motion/use-hydrated-reduced-motion";
import { MARQUEE_WORDS } from "@/content/landing";

/**
 * Single-row editorial workflow strip.
 * Renders each word EXACTLY ONCE (zero clones, zero aria-hidden duplicates).
 * Uses a subtle slow horizontal plate drift (~28s cycle) under normal motion,
 * and stays completely static under prefers-reduced-motion.
 */
export function MarqueeSection() {
  const prefersReduced = useHydratedReducedMotion();

  return (
    <section
      aria-label="FLUXORA workflow"
      className="overflow-x-clip border-y border-ice bg-canvas py-5 sm:py-6"
    >
      <div className="[scrollbar-width:none] overflow-x-auto [&::-webkit-scrollbar]:hidden">
        <motion.div
          data-workflow-strip="true"
          animate={prefersReduced ? { x: 0 } : { x: [-14, 14, -14] }}
          transition={
            prefersReduced
              ? { duration: 0 }
              : {
                  duration: 28,
                  repeat: Infinity,
                  ease: "easeInOut",
                }
          }
          className="mx-auto flex w-max min-w-full flex-nowrap items-center justify-start gap-5 px-6 sm:justify-center sm:gap-7 md:gap-9"
        >
          {MARQUEE_WORDS.map((word, index) => (
            <React.Fragment key={word}>
              <span className="font-mono-num text-base font-bold tracking-[0.06em] whitespace-nowrap text-obsidian sm:text-lg lg:text-[22px]">
                {word}
              </span>
              {index < MARQUEE_WORDS.length - 1 && (
                <span
                  aria-hidden="true"
                  className={
                    index === 2
                      ? "size-2 shrink-0 rounded-full bg-lime ring-1 ring-obsidian/45"
                      : index % 2 === 0
                        ? "size-1.5 shrink-0 rounded-full bg-powder"
                        : "size-1.5 shrink-0 rounded-full bg-taupe"
                  }
                />
              )}
            </React.Fragment>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
