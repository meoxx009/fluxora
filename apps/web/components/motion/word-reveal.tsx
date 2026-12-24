"use client";

import * as React from "react";
import { motion } from "motion/react";

import { useHydratedReducedMotion } from "./use-hydrated-reduced-motion";

export interface WordRevealProps {
  text: string;
  className?: string;
  id?: string;
  as?: "h1" | "h2" | "h3";
  delay?: number;
  highlightWord?: string;
}

/**
 * Editorial word-by-word heading reveal using transform + opacity only.
 * Hydration-safe and immediately legible under prefers-reduced-motion.
 */
export function WordReveal({
  text,
  className,
  id,
  as = "h1",
  delay = 0.04,
  highlightWord,
}: WordRevealProps) {
  const prefersReduced = useHydratedReducedMotion();
  const words = text.split(" ");
  const HeadingTag = as;

  return (
    <HeadingTag id={id} className={className}>
      {words.map((word, index) => {
        const clean = word.replace(/[.,!?]/g, "");
        const isHighlight =
          Boolean(highlightWord) && clean.toLowerCase() === highlightWord?.toLowerCase();

        return (
          <span key={`${word}-${index}`} className="inline-block overflow-hidden align-bottom">
            <motion.span
              className="inline-block pr-[0.22em]"
              initial={prefersReduced ? { opacity: 1, y: 0 } : { opacity: 0.001, y: "0.45em" }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: prefersReduced ? 0.01 : 0.52,
                delay: prefersReduced ? 0 : delay + index * 0.065,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              {isHighlight ? (
                <span className="relative inline-block">
                  <span className="relative z-10">{word}</span>
                  <span
                    aria-hidden="true"
                    className="absolute right-0 bottom-[0.06em] left-0 z-0 h-[0.22em] rounded-full bg-powder/80"
                  />
                </span>
              ) : (
                word
              )}
            </motion.span>
          </span>
        );
      })}
    </HeadingTag>
  );
}
