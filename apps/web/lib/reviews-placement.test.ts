import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const WEB_ROOT = path.resolve(__dirname, "..");

function readWebFile(relPath: string): string {
  return fs.readFileSync(path.join(WEB_ROOT, relPath), "utf8");
}

describe("reviews footer placement invariants", () => {
  it("places Show Reviews inside the Footer Explore navigation right after NAV_LINKS", () => {
    const footer = readWebFile("components/marketing/footer.tsx");
    expect(footer).toContain("<ShowReviewsTrigger />");
    const exploreNavIdx = footer.indexOf('aria-label="Footer explore"');
    const navLinksIdx = footer.indexOf("NAV_LINKS.map");
    const triggerIdx = footer.indexOf("<ShowReviewsTrigger />");
    const accountNavIdx = footer.indexOf('aria-label="Footer account"');

    expect(exploreNavIdx).toBeGreaterThan(-1);
    expect(navLinksIdx).toBeGreaterThan(exploreNavIdx);
    expect(triggerIdx).toBeGreaterThan(navLinksIdx);
    expect(triggerIdx).toBeLessThan(accountNavIdx);
  });

  it("removes floating review launcher and inline ReviewsSection from the landing page", () => {
    const page = readWebFile("app/page.tsx");
    expect(page).not.toContain("ReviewsSection");
    expect(page).not.toContain("FloatingReviewsWidget");
    expect(page).not.toContain("ReviewsWidgetProvider");
    expect(
      fs.existsSync(path.join(WEB_ROOT, "components/marketing/floating-reviews-widget.tsx")),
    ).toBe(false);
    expect(fs.existsSync(path.join(WEB_ROOT, "components/marketing/reviews-section.tsx"))).toBe(
      false,
    );
  });

  it("opens a dialog without navigating to another route", () => {
    const modal = readWebFile("components/marketing/footer-reviews-modal.tsx");
    expect(modal).toContain("Show Reviews");
    expect(modal).toContain("DialogPrimitive.Trigger");
    expect(modal).not.toContain("router.push");
    expect(modal).not.toContain('href="/reviews"');
    expect(modal).not.toContain("fixed right-4 bottom-");
    expect(modal).toContain("Load More Reviews");
    expect(modal).toContain("Be the first to share your experience.");
    expect(modal).toContain("Reviews are temporarily unavailable.");
    expect(modal).toContain("Write a Review");
  });
});
