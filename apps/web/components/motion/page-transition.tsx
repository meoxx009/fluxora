"use client";

import * as React from "react";
import { motion } from "motion/react";

import { useHydratedReducedMotion } from "./use-hydrated-reduced-motion";

export const PAGE_TRANSITION_EASE = [0.22, 1, 0.36, 1] as const;
export const PAGE_TRANSITION_DURATION = 0.18;

/**
 * Determine whether the root App Router template should animate this pathname.
 * Workspace routes (/app/* and /demo/*) are skipped because AppShell animates
 * only the inner <main> content so persistent sidebar/header chrome never flickers.
 */
export function shouldWrapRootTemplate(pathname: string | null): boolean {
  if (!pathname) return true;
  return (
    pathname !== "/demo" &&
    !pathname.startsWith("/demo/") &&
    pathname !== "/app" &&
    !pathname.startsWith("/app/")
  );
}

export interface PageTransitionProps {
  children: React.ReactNode;
  transitionKey?: string;
  className?: string;
}

/**
 * Lightweight, non-blocking route entrance transition.
 * - GPU-only (opacity + transform y), never animates layout properties.
 * - No AnimatePresence exit lock so navigation and interaction stay instant.
 * - Hydration-safe: useHydratedReducedMotion returns false on SSR & first paint.
 * - Respects both OS prefers-reduced-motion and in-app html[data-reduce-motion="true"].
 */
export function PageTransition({ children, transitionKey, className }: PageTransitionProps) {
  const prefersReduced = useHydratedReducedMotion();

  return (
    <motion.div
      key={transitionKey}
      initial={prefersReduced ? false : { opacity: 0.96, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: prefersReduced ? 0 : PAGE_TRANSITION_DURATION,
        ease: PAGE_TRANSITION_EASE,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
