"use client";

import * as React from "react";
import { MotionConfig } from "motion/react";
import { CustomCursor } from "./custom-cursor";
import { useHydratedReducedMotion } from "./use-hydrated-reduced-motion";

/**
 * Global motion boundary enforcing OS prefers-reduced-motion AND user Reduce Motion setting
 * across all Motion components, mounting the single fine-pointer CustomCursor once per session.
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  const reduced = useHydratedReducedMotion();
  return (
    <MotionConfig
      reducedMotion={reduced ? "always" : "user"}
      transition={{ ease: [0.22, 1, 0.36, 1] }}
    >
      <CustomCursor />
      {children}
    </MotionConfig>
  );
}
