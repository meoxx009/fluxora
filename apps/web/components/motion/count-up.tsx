"use client";

import * as React from "react";
import { animate, useInView } from "motion/react";

import { useHydratedReducedMotion } from "./use-hydrated-reduced-motion";

const INR_FORMATTER = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

export interface CountUpProps {
  value: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
  format?: "inr" | "number";
  className?: string;
}

export function CountUp({
  value,
  prefix = "",
  suffix = "",
  duration = 0.75,
  format = "number",
  className,
}: CountUpProps) {
  const ref = React.useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.3 });
  const prefersReduced = useHydratedReducedMotion();
  const [display, setDisplay] = React.useState<number>(value);

  React.useEffect(() => {
    if (!inView || prefersReduced) return;

    const controls = animate(0, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });

    return () => controls.stop();
  }, [duration, inView, prefersReduced, value]);

  const current = prefersReduced ? value : display;
  const absFormatted =
    format === "inr" ? INR_FORMATTER.format(Math.abs(current)) : Math.abs(current).toString();
  const sign = current < 0 ? "−" : "";

  return (
    <span ref={ref} className={className}>
      {sign}
      {prefix}
      {absFormatted}
      {suffix}
    </span>
  );
}
