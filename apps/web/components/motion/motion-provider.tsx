"use client";

import * as React from "react";
import { MotionConfig } from "motion/react";

/**
 * Global motion boundary enforcing prefers-reduced-motion across all Motion components.
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </MotionConfig>
  );
}
