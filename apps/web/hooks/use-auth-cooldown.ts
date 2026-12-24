"use client";

import * as React from "react";

/**
 * Honest server-driven cooldown countdown stored briefly in sessionStorage.
 * Only activates when startCooldown(seconds) is called with a real Retry-After duration.
 * Never fabricates a reset time and never creates a permanent client-side lockout.
 */
export function useAuthCooldown(storageKey: string) {
  const [remainingSeconds, setRemainingSeconds] = React.useState(0);

  // Restore active cooldown (if any) after mount without synchronous setState in effect.
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const rafId = window.requestAnimationFrame(() => {
      try {
        const raw = window.sessionStorage.getItem(storageKey);
        if (!raw) return;
        const until = Number.parseInt(raw, 10);
        if (Number.isFinite(until) && until > Date.now()) {
          setRemainingSeconds(Math.ceil((until - Date.now()) / 1000));
        } else {
          window.sessionStorage.removeItem(storageKey);
        }
      } catch {
        // Ignore storage errors.
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [storageKey]);

  React.useEffect(() => {
    if (remainingSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          try {
            window.sessionStorage.removeItem(storageKey);
          } catch {
            // Ignore.
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [remainingSeconds, storageKey]);

  const startCooldown = React.useCallback(
    (seconds: number) => {
      const clamped = Math.max(0, Math.min(Math.ceil(seconds), 3600));
      if (clamped <= 0) return;
      const until = Date.now() + clamped * 1000;
      try {
        window.sessionStorage.setItem(storageKey, String(until));
      } catch {
        // Ignore.
      }
      setRemainingSeconds(clamped);
    },
    [storageKey],
  );

  return { remainingSeconds, isCoolingDown: remainingSeconds > 0, startCooldown };
}
