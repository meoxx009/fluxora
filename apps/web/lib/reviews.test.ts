import { describe, expect, it } from "vitest";

import {
  formatReviewDate,
  reviewSubmissionSchema,
  sanitizeReviewInput,
  truncateReviewExcerpt,
} from "./reviews";

describe("reviews.ts", () => {
  it("validates valid submissions and rejects bad email, rating, or short text", () => {
    const ok = reviewSubmissionSchema.safeParse({
      full_name: "Ananya Verma",
      email: "ananya@example.in",
      rating: 5,
      review_text: "Very clear financial projections before investing.",
    });
    expect(ok.success).toBe(true);

    expect(
      reviewSubmissionSchema.safeParse({
        full_name: "A",
        email: "bad-email",
        rating: 6,
        review_text: "Too short",
      }).success,
    ).toBe(false);
  });

  it("sanitizes HTML tags and extra whitespace cleanly", () => {
    expect(sanitizeReviewInput("  <b>Great</b>   tool  <script>x</script> ")).toBe("Great tool x");
  });

  it("formats ISO dates in readable en-IN format", () => {
    expect(formatReviewDate("2026-12-25T10:00:00Z")).toContain("2026");
  });

  it("truncates long review text cleanly on a word boundary for the compact strip", () => {
    expect(truncateReviewExcerpt("Short honest feedback.", 60)).toBe("Short honest feedback.");
    const longText =
      "Very helpful financial breakdown for testing pricing and break-even before spending any money on my first local cafe setup.";
    const excerpt = truncateReviewExcerpt(longText, 70);
    expect(excerpt.endsWith("…")).toBe(true);
    expect(excerpt.length).toBeLessThanOrEqual(71);
  });
});
