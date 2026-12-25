import * as React from "react";

/**
 * Pure zero-dependency debounce scheduler (shared between hooks and unit tests).
 */
export function createDebounceScheduler<T>(onEmit: (value: T) => void, delayMs = 300) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  return {
    schedule(value: T) {
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        onEmit(value);
      }, delayMs);
    },
    cancel() {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
    },
  };
}

/**
 * Returns a debounced copy of `value` that updates only after `delayMs` of inactivity.
 * Used for search inputs (250–350 ms) to avoid unnecessary re-filtering or duplicate requests.
 */
export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = React.useState<T>(value);

  React.useEffect(() => {
    const scheduler = createDebounceScheduler<T>((next) => setDebounced(next), delayMs);
    scheduler.schedule(value);
    return () => scheduler.cancel();
  }, [value, delayMs]);

  return debounced;
}
