import { describe, expect, it } from "vitest";

import { formatReviewDate, reviewSubmissionSchema, sanitizeReviewInput } from "./reviews";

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
});
