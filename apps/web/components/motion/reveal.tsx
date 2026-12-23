"use client";

import * as React from "react";
import { motion, type HTMLMotionProps } from "motion/react";

import { useHydratedReducedMotion } from "./use-hydrated-reduced-motion";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

export interface RevealProps extends HTMLMotionProps<"div"> {
  delay?: number;
  y?: number;
  duration?: number;
  /** Render visible immediately on mount (use above the fold) instead of waiting for scroll. */
  immediate?: boolean;
}

export function Reveal({
  children,
  delay = 0,
  y = 16,
  duration = 0.4,
  immediate = false,
  className,
  ...props
}: RevealProps) {
  const prefersReduced = useHydratedReducedMotion();
  const offset = prefersReduced ? 0 : y;

  if (immediate) {
    return (
      <motion.div
        initial={{ opacity: 0, y: offset }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: prefersReduced ? 0.15 : duration, delay, ease: EASE_OUT }}
        className={className}
        {...props}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: offset }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: prefersReduced ? 0.15 : duration, delay, ease: EASE_OUT }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}
