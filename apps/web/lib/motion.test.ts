import { describe, expect, it } from "vitest";

import {
  PAGE_TRANSITION_DURATION,
  PAGE_TRANSITION_EASE,
  shouldWrapRootTemplate,
} from "@/components/motion/page-transition";

describe("PageTransition helpers", () => {
  it("keeps route transition duration lightweight and non-blocking", () => {
    expect(PAGE_TRANSITION_DURATION).toBeGreaterThan(0);
    expect(PAGE_TRANSITION_DURATION).toBeLessThanOrEqual(0.22);
    expect(PAGE_TRANSITION_EASE).toHaveLength(4);
  });

  it("wraps public and auth routes in root template", () => {
    expect(shouldWrapRootTemplate("/")).toBe(true);
    expect(shouldWrapRootTemplate("/login")).toBe(true);
    expect(shouldWrapRootTemplate("/signup")).toBe(true);
    expect(shouldWrapRootTemplate("/forgot-password")).toBe(true);
    expect(shouldWrapRootTemplate("/reset-password")).toBe(true);
    expect(shouldWrapRootTemplate(null)).toBe(true);
  });

  it("skips workspace routes owned by AppShell to avoid double-wrapping", () => {
    expect(shouldWrapRootTemplate("/demo")).toBe(false);
    expect(shouldWrapRootTemplate("/demo/finance")).toBe(false);
    expect(shouldWrapRootTemplate("/demo/simulator")).toBe(false);
    expect(shouldWrapRootTemplate("/app")).toBe(false);
    expect(shouldWrapRootTemplate("/app/ideas/123")).toBe(false);
    expect(shouldWrapRootTemplate("/app/ideas/123/legal")).toBe(false);
  });
});
