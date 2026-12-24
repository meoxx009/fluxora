"use client";

import * as React from "react";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  const cleanups: Array<() => void> = [];
  if (typeof window.matchMedia === "function") {
    const mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY);
    mediaQuery.addEventListener("change", callback);
    cleanups.push(() => mediaQuery.removeEventListener("change", callback));
  }
  if (typeof MutationObserver !== "undefined" && document.documentElement) {
    const observer = new MutationObserver(callback);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-reduce-motion"],
    });
    cleanups.push(() => observer.disconnect());
  }
  return () => {
    for (const fn of cleanups) fn();
  };
}

function getSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  const osReduced =
    typeof window.matchMedia === "function" && window.matchMedia(REDUCED_MOTION_QUERY).matches;
  const userReduced = document.documentElement?.dataset.reduceMotion === "true";
  return osReduced || userReduced;
}

function getServerSnapshot(): boolean {
  return false;
}

/**
 * Hydration-safe reduced-motion hook combining:
 * 1. OS `prefers-reduced-motion: reduce` (always respected; never overridden).
 * 2. User Accessibility preference `html[data-reduce-motion="true"]`.
 */
export function useHydratedReducedMotion(): boolean {
  return React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
