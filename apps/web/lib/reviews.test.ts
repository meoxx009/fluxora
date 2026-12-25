import { describe, expect, it } from "vitest";

import {
  REVIEW_SUBMITTED_MESSAGE,
  computeReviewSummary,
  formatReviewDate,
  mergeUniqueReviews,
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

  it("computes honest review summaries without fabricating 0 ratings when empty", () => {
    expect(computeReviewSummary([], 0, null)).toEqual({
      totalApproved: 0,
      averageRating: null,
    });
    const sample = [
      {
        id: "r1",
        full_name: "Riya",
        rating: 5,
        review_text: "Clear math and zero fluff.",
        created_at: "2026-12-25T10:00:00Z",
      },
      {
        id: "r2",
        full_name: "Kabir",
        rating: 4,
        review_text: "Useful for cafe cost planning.",
        created_at: "2026-12-24T10:00:00Z",
      },
    ];
    expect(computeReviewSummary(sample, 10, 4.7)).toEqual({
      totalApproved: 10,
      averageRating: 4.7,
    });
    expect(computeReviewSummary(sample, null, null)).toEqual({
      totalApproved: 2,
      averageRating: 4.5,
    });
  });

  it("deduplicates paginated approved reviews by id and uses the exact moderation notice", () => {
    const a = {
      id: "r1",
      full_name: "Riya",
      rating: 5,
      review_text: "First page item.",
      created_at: "2026-12-25T10:00:00Z",
    };
    const b = {
      id: "r2",
      full_name: "Kabir",
      rating: 4,
      review_text: "Second page item.",
      created_at: "2026-12-24T10:00:00Z",
    };
    expect(mergeUniqueReviews([a], [a, b])).toEqual([a, b]);
    expect(REVIEW_SUBMITTED_MESSAGE).toBe(
      "Thank you for sharing your experience. Your review has been submitted for moderation.",
    );
  });
});
