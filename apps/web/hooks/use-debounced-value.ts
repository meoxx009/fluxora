import * as React from "react";

/**
 * Returns a debounced copy of `value` that updates only after `delayMs` of inactivity.
 * Used for search inputs (250–350 ms) to avoid unnecessary re-filtering or duplicate requests.
 */
export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = React.useState<T>(value);

  React.useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
