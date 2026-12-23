"use client";

import * as React from "react";
import { motion } from "motion/react";

import { useHydratedReducedMotion } from "./use-hydrated-reduced-motion";

export interface DrawPathProps {
  d: string;
  className?: string;
  strokeWidth?: number;
  delay?: number;
  duration?: number;
}

export function DrawPath({
  d,
  className,
  strokeWidth = 2,
  delay = 0,
  duration = 0.65,
}: DrawPathProps) {
  const prefersReduced = useHydratedReducedMotion();

  return (
    <motion.path
      d={d}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      initial={prefersReduced ? { opacity: 1 } : { pathLength: 0, opacity: 0.3 }}
      whileInView={prefersReduced ? { opacity: 1 } : { pathLength: 1, opacity: 1 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: prefersReduced ? 0 : duration, delay, ease: [0.22, 1, 0.36, 1] }}
    />
  );
}
