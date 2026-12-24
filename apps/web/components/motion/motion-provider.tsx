"use client";

import * as React from "react";
import { MotionConfig } from "motion/react";
import { CustomCursor } from "./custom-cursor";

/**
 * Global motion boundary enforcing prefers-reduced-motion across all Motion components
 * and mounting the single fine-pointer CustomCursor instance once per app session.
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ ease: [0.22, 1, 0.36, 1] }}>
      <CustomCursor />
      {children}
    </MotionConfig>
  );
}
