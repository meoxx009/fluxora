"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, MessageSquarePlus } from "lucide-react";

import { useHydratedReducedMotion } from "@/components/motion/use-hydrated-reduced-motion";
import { Button, Skeleton } from "@/components/ui";
import { formatReviewDate, truncateReviewExcerpt } from "@/lib/reviews";
import { cn } from "@/lib/utils";
import { useReviewsWidget } from "./floating-reviews-widget";
import { ReviewStarRow } from "./review-submission-form";

const AUTO_SLIDE_MS = 7000;

/**
 * Compact landing-page editorial review preview strip (positioned after CTA, before Footer).
 * Shares state and API cache with FloatingReviewsWidget — clicking "View all reviews" or
 * "Leave a review" opens the single accessible Community Reviews popup.
 */
export function ReviewsSection() {
  const reducedMotion = useHydratedReducedMotion();
  const { items: reviews, loadingInitial, open, openReviews } = useReviewsWidget();
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [paused, setPaused] = React.useState(false);

  React.useEffect(() => {
    if (reducedMotion || paused || open || reviews.length <= 1) return;
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % reviews.length);
    }, AUTO_SLIDE_MS);
    return () => window.clearInterval(id);
  }, [open, paused, reducedMotion, reviews.length]);

  const safeIndex = reviews.length > 0 ? activeIndex % reviews.length : 0;
  const activeReview = reviews[safeIndex] ?? null;

  const handlePrev = () => {
    if (reviews.length <= 1) return;
    setActiveIndex((prev) => (prev - 1 + reviews.length) % reviews.length);
  };

  const handleNext = () => {
    if (reviews.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % reviews.length);
  };

  return (
    <section
      id="reviews"
      aria-labelledby="reviews-heading"
      className="border-t border-ice bg-linen/50 py-8 md:py-10"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setPaused(false);
        }
      }}
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:gap-6 lg:px-8">
        <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
          <div className="shrink-0">
            <h2 id="reviews-heading" className="type-label text-ink-muted">
              Community reviews
            </h2>
            <p className="text-[11px] text-ink-muted">Moderated · emails private</p>
          </div>

          <div className="min-w-0 flex-1">
            {loadingInitial ? (
              <div
                className="flex flex-col gap-2 rounded-lg border border-ice bg-surface px-4 py-3"
                aria-busy="true"
                aria-label="Loading approved reviews"
              >
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-3.5 w-20" />
                  <Skeleton className="h-3 w-28" />
                </div>
                <Skeleton className="h-4 w-full" />
              </div>
            ) : !activeReview ? (
              <div
                className="rounded-lg border border-dashed border-ice bg-surface px-4 py-3"
                data-testid="reviews-empty-state"
              >
                <p className="text-xs font-semibold text-ink">No approved reviews yet</p>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
                  Reviews appear only after moderation — we never display fabricated testimonials.
                  Use <strong className="font-medium text-ink">Leave a review</strong> to share your
                  honest feedback.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => openReviews("list")}
                  aria-label="Open all approved community reviews"
                  className="flex w-full cursor-pointer flex-col gap-1.5 rounded-lg border border-ice bg-surface px-4 py-3 text-left transition-colors hover:bg-cotton/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <ReviewStarRow rating={activeReview.rating} />
                    <span className="type-numeric text-[11px] text-ink-muted">
                      {activeReview.full_name} · {formatReviewDate(activeReview.created_at)}
                    </span>
                  </div>
                  <p className="text-sm leading-snug text-ink">
                    &ldquo;{truncateReviewExcerpt(activeReview.review_text, 140)}&rdquo;
                  </p>
                </button>

                {reviews.length > 1 && (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {reviews.map((item, idx) => (
                        <button
                          key={item.id}
                          type="button"
                          aria-label={`Show review ${idx + 1} of ${reviews.length}`}
                          aria-current={idx === safeIndex ? "true" : undefined}
                          onClick={() => setActiveIndex(idx)}
                          className={cn(
                            "h-1.5 rounded-full transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none",
                            idx === safeIndex ? "w-5 bg-ink" : "w-1.5 bg-ice hover:bg-ink-muted",
                          )}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="secondary"
                        size="icon"
                        className="size-8"
                        aria-label="Previous review"
                        onClick={handlePrev}
                      >
                        <ChevronLeft className="size-4" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="icon"
                        className="size-8"
                        aria-label="Next review"
                        onClick={handleNext}
                      >
                        <ChevronRight className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-center">
          {reviews.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="min-h-10 shrink-0"
              onClick={() => openReviews("list")}
            >
              View all
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-10 shrink-0"
            data-testid="open-review-modal-btn"
            onClick={() => openReviews("write")}
          >
            <MessageSquarePlus className="size-4" strokeWidth={1.5} aria-hidden="true" />
            Leave a review
          </Button>
        </div>
      </div>
    </section>
  );
}
