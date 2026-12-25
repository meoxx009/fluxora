import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createDebounceScheduler } from "./use-debounced-value";

describe("createDebounceScheduler (300 ms search debounce)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("coalesces rapid typing and emits only the latest query after 300 ms", () => {
    const emitted: string[] = [];
    const scheduler = createDebounceScheduler<string>((v) => emitted.push(v), 300);

    scheduler.schedule("c");
    vi.advanceTimersByTime(100);
    scheduler.schedule("ca");
    vi.advanceTimersByTime(100);
    scheduler.schedule("cafe");

    expect(emitted).toEqual([]);
    vi.advanceTimersByTime(299);
    expect(emitted).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(emitted).toEqual(["cafe"]);
  });

  it("cancels obsolete pending search cleanly", () => {
    const emitted: string[] = [];
    const scheduler = createDebounceScheduler<string>((v) => emitted.push(v), 300);

    scheduler.schedule("old-query");
    vi.advanceTimersByTime(150);
    scheduler.cancel();
    vi.advanceTimersByTime(500);
    expect(emitted).toEqual([]);
  });
});
