"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowLeft, Loader2, MessageSquarePlus, RefreshCw, Star, X } from "lucide-react";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Banner,
  Button,
  Skeleton,
} from "@/components/ui";
import {
  REVIEW_SUBMITTED_MESSAGE,
  fetchApprovedReviewsPage,
  formatReviewDate,
  mergeUniqueReviews,
  truncateReviewExcerpt,
  type PublicReview,
  type ReviewSubmissionResult,
} from "@/lib/reviews";
import { cn } from "@/lib/utils";
import { ReviewStarRow, ReviewSubmissionForm } from "./review-submission-form";

const REVIEWS_PAGE_SIZE = 6;
type ModalView = "list" | "write";

function ReviewListSkeleton() {
  return (
    <div
      className="flex flex-col gap-2.5"
      aria-busy="true"
      aria-label="Loading approved community reviews"
    >
      {[1, 2, 3].map((n) => (
        <div
          key={n}
          className="flex flex-col gap-2 rounded-xl border border-ice bg-surface px-4 py-3.5"
        >
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3.5 w-20" />
          </div>
          <Skeleton className="h-3.5 w-full" />
        </div>
      ))}
    </div>
  );
}

/**
 * The ONLY public landing-page entry point for reviews.
 * Renders as a plain "Show Reviews" link inside the Footer Explore navigation,
 * matching How it works / Why FLUXORA / FAQ visually.
 *
 * Clicking opens a single accessible modal over the current page (zero route change),
 * fetching approved reviews lazily from GET /api/v1/reviews with pagination.
 * Native Radix DialogTrigger guarantees focus restoration to this exact footer link.
 */
export function ShowReviewsTrigger() {
  const [open, setOpen] = React.useState(false);
  const [view, setView] = React.useState<ModalView>("list");
  const [items, setItems] = React.useState<PublicReview[]>([]);
  const [totalApproved, setTotalApproved] = React.useState<number | null>(null);
  const [backendAverage, setBackendAverage] = React.useState<number | null>(null);
  const [hasMore, setHasMore] = React.useState(false);
  const [nextOffset, setNextOffset] = React.useState<number | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [loadedOnce, setLoadedOnce] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [confirmation, setConfirmation] = React.useState<string | null>(null);

  const abortRef = React.useRef<AbortController | null>(null);

  React.useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const fetchFirstPage = React.useCallback(
    (force = false) => {
      if (loadedOnce && !force && !error) return;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true);
      setError(null);

      void fetchApprovedReviewsPage({
        limit: REVIEWS_PAGE_SIZE,
        offset: 0,
        signal: controller.signal,
      })
        .then((page) => {
          if (controller.signal.aborted) return;
          setItems(page.items);
          setTotalApproved(page.total_approved);
          setBackendAverage(page.average_rating);
          setHasMore(page.has_more);
          setNextOffset(page.next_offset);
          setLoadedOnce(true);
        })
        .catch(() => {
          if (controller.signal.aborted) return;
          setError("Reviews are temporarily unavailable.");
          setLoadedOnce(true);
        })
        .finally(() => {
          if (abortRef.current === controller) {
            setLoading(false);
          }
        });
    },
    [error, loadedOnce],
  );

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      setView("list");
      // Always refresh if empty or previously errored so newly approved reviews appear immediately.
      fetchFirstPage(items.length === 0 || Boolean(error));
    }
  };

  const handleLoadMore = () => {
    if (loadingMore || !hasMore || nextOffset === null) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoadingMore(true);
    setError(null);

    void fetchApprovedReviewsPage({
      limit: REVIEWS_PAGE_SIZE,
      offset: nextOffset,
      signal: controller.signal,
    })
      .then((page) => {
        if (controller.signal.aborted) return;
        setItems((prev) => mergeUniqueReviews(prev, page.items));
        if (page.total_approved !== null) setTotalApproved(page.total_approved);
        if (page.average_rating !== null) setBackendAverage(page.average_rating);
        setHasMore(page.has_more);
        setNextOffset(page.next_offset);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setError("Reviews are temporarily unavailable.");
      })
      .finally(() => {
        if (abortRef.current === controller) {
          setLoadingMore(false);
        }
      });
  };

  const handleSubmitted = (result: ReviewSubmissionResult) => {
    if (result.status === "approved") {
      if (result.review) {
        const published = result.review;
        setItems((prev) => mergeUniqueReviews([published], prev));
        setTotalApproved((prev) => (prev !== null ? prev + 1 : null));
        setBackendAverage(null);
      }
      setConfirmation(result.message || REVIEW_SUBMITTED_MESSAGE);
      setView("list");
      // Refresh directly from GET /api/v1/reviews so counts and ratings match the backend exactly.
      fetchFirstPage(true);
      return;
    }
    setConfirmation(result.message);
    setView("list");
  };

  const displayCount =
    totalApproved !== null ? Math.max(totalApproved, items.length) : items.length;

  // Never display an inaccurate average computed from only the first page.
  const exactAverage = React.useMemo<number | null>(() => {
    if (
      typeof backendAverage === "number" &&
      Number.isFinite(backendAverage) &&
      backendAverage > 0
    ) {
      return Math.round(backendAverage * 10) / 10;
    }
    if (!hasMore && items.length > 0) {
      const sum = items.reduce((acc, item) => acc + item.rating, 0);
      return Math.round((sum / items.length) * 10) / 10;
    }
    return null;
  }, [backendAverage, hasMore, items]);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={handleOpenChange}>
      <DialogPrimitive.Trigger asChild>
        <button
          type="button"
          data-testid="footer-show-reviews-link"
          className="type-small inline-flex min-h-9 w-fit cursor-pointer items-center text-left text-ink-muted transition-colors hover:text-obsidian focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-obsidian motion-reduce:transition-none"
        >
          Show Reviews
        </button>
      </DialogPrimitive.Trigger>

      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-obsidian/45 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 motion-reduce:animate-none" />
        <DialogPrimitive.Content
          data-testid="reviews-popup-dialog"
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-ice bg-surface text-ink shadow-xl duration-200",
            "pb-[env(safe-area-inset-bottom)]",
            "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-bottom-4",
            "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-4",
            "sm:inset-auto sm:top-1/2 sm:left-1/2 sm:max-h-[80vh] sm:w-[calc(100%-2rem)] sm:max-w-[700px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:pb-0",
            "sm:data-[state=closed]:slide-out-to-bottom-0 sm:data-[state=closed]:zoom-out-95",
            "sm:data-[state=open]:slide-in-from-bottom-0 sm:data-[state=open]:zoom-in-95",
            "motion-reduce:animate-none",
          )}
        >
          {/* Mobile sheet grabber */}
          <div
            aria-hidden="true"
            className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-ice sm:hidden"
          />

          {/* Sticky modal header */}
          <div className="flex items-start justify-between gap-3 border-b border-ice px-5 pt-4 pb-4 sm:px-6 sm:pt-5">
            <div className="flex min-w-0 flex-col gap-1">
              <DialogPrimitive.Title className="font-display text-xl leading-snug font-bold text-obsidian sm:text-2xl">
                {view === "write" ? "Write a Review" : "Community Reviews"}
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="type-small text-ink-muted">
                {view === "write"
                  ? "Valid reviews publish immediately. Emails stay private and are never shown publicly."
                  : "Public founder feedback — expand any review to read it in full."}
              </DialogPrimitive.Description>
            </div>
            <DialogPrimitive.Close
              aria-label="Close reviews dialog"
              data-testid="reviews-popup-close"
              className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-ice bg-surface text-ink-muted transition-colors hover:bg-surface-subtle hover:text-obsidian focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-obsidian motion-reduce:transition-none"
            >
              <X className="size-4" strokeWidth={1.75} aria-hidden="true" />
            </DialogPrimitive.Close>
          </div>

          {/* Summary bar (list view) or back control (write view) */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ice bg-linen/45 px-5 py-3 sm:px-6">
            {view === "list" ? (
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <Star
                    className={cn(
                      "size-4",
                      exactAverage !== null
                        ? "fill-obsidian text-obsidian"
                        : "fill-transparent text-ink-muted",
                    )}
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                  <span className="font-mono-num text-sm font-bold text-obsidian">
                    {exactAverage !== null
                      ? `${exactAverage.toFixed(1)} / 5`
                      : hasMore
                        ? "Load all for average"
                        : "No ratings yet"}
                  </span>
                </div>
                <span aria-hidden="true" className="h-4 w-px bg-ice" />
                <span className="type-numeric text-xs font-medium text-ink-muted">
                  {displayCount} approved review{displayCount === 1 ? "" : "s"}
                </span>
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setView("list")}
                data-testid="popup-back-to-reviews-btn"
              >
                <ArrowLeft className="size-4" strokeWidth={1.6} aria-hidden="true" />
                Back to reviews
              </Button>
            )}
          </div>

          {/* Scrollable content body */}
          <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">
            {view === "write" ? (
              <ReviewSubmissionForm
                idPrefix="footer-review"
                onSubmitted={handleSubmitted}
                onCancel={() => setView("list")}
              />
            ) : (
              <div className="flex flex-col gap-4">
                {confirmation && (
                  <Banner
                    variant="info"
                    title="Published"
                    data-testid="review-submission-confirmation"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <p className="type-small text-ink-muted">{confirmation}</p>
                      <button
                        type="button"
                        onClick={() => setConfirmation(null)}
                        className="shrink-0 cursor-pointer self-start text-xs font-semibold text-obsidian underline underline-offset-4 sm:self-auto"
                      >
                        Dismiss
                      </button>
                    </div>
                  </Banner>
                )}

                {error && (
                  <Banner
                    variant="warning"
                    title="Reviews are temporarily unavailable."
                    data-testid="reviews-error-state"
                  >
                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                      <p className="type-small text-ink-muted">
                        Please try again in a moment. No sample or unverified reviews are shown as
                        fallback.
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => fetchFirstPage(true)}
                        data-testid="reviews-retry-btn"
                      >
                        <RefreshCw className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                        Retry
                      </Button>
                    </div>
                  </Banner>
                )}

                {loading && items.length === 0 ? (
                  <ReviewListSkeleton />
                ) : items.length === 0 && !error ? (
                  <div
                    className="flex flex-col items-start gap-2 rounded-xl border border-dashed border-ice bg-linen/45 p-6"
                    data-testid="popup-reviews-empty-state"
                  >
                    <p className="font-display text-lg font-semibold text-obsidian">
                      Be the first to share your experience.
                    </p>
                    <p className="type-small text-ink-muted">
                      Approved community reviews appear here after moderation — we never display
                      fabricated testimonials.
                    </p>
                  </div>
                ) : items.length > 0 ? (
                  <>
                    <Accordion type="multiple" className="flex flex-col gap-2.5">
                      {items.map((review) => (
                        <AccordionItem
                          key={review.id}
                          value={review.id}
                          data-testid={`review-accordion-item-${review.id}`}
                          className="rounded-xl border border-ice bg-canvas px-4 transition-colors duration-150 last:border-b data-[state=open]:border-obsidian/35 data-[state=open]:bg-linen/30 motion-reduce:transition-none"
                        >
                          <AccordionTrigger className="items-start py-3.5 font-body text-sm font-normal hover:text-ink">
                            <div className="flex min-w-0 flex-1 flex-col gap-1 pr-2 text-left">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="truncate font-display text-sm font-semibold text-obsidian">
                                  {review.full_name}
                                </span>
                                <span className="type-numeric shrink-0 text-[11px] font-normal text-ink-muted">
                                  {formatReviewDate(review.created_at)}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <ReviewStarRow rating={review.rating} />
                                <span className="line-clamp-1 min-w-0 flex-1 text-xs text-ink-muted">
                                  {truncateReviewExcerpt(review.review_text, 84)}
                                </span>
                                <span className="shrink-0 text-[11px] font-medium text-obsidian underline underline-offset-2">
                                  Read More
                                </span>
                              </div>
                            </div>
                          </AccordionTrigger>
                          <AccordionContent className="pt-0.5 pb-4">
                            <div className="flex flex-col gap-2.5 border-t border-ice pt-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <ReviewStarRow rating={review.rating} size="md" />
                                <span className="type-numeric text-xs text-ink-muted">
                                  {review.full_name} · {formatReviewDate(review.created_at)}
                                </span>
                              </div>
                              <p className="text-sm leading-relaxed whitespace-pre-line text-ink">
                                {review.review_text}
                              </p>
                            </div>
                          </AccordionContent>
                        </AccordionItem>
                      ))}
                    </Accordion>

                    {hasMore && (
                      <div className="flex justify-center pt-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={loadingMore}
                          onClick={handleLoadMore}
                          data-testid="reviews-load-more-btn"
                        >
                          {loadingMore ? (
                            <>
                              <Loader2
                                className="size-4 animate-spin motion-reduce:animate-none"
                                aria-hidden="true"
                              />
                              Loading more…
                            </>
                          ) : (
                            "Load More Reviews"
                          )}
                        </Button>
                      </div>
                    )}
                  </>
                ) : null}
              </div>
            )}
          </div>

          {/* Footer action bar with compact Write a Review button */}
          {view === "list" && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ice bg-surface px-5 py-3 sm:px-6">
              <p className="text-xs text-ink-muted">Emails stay private</p>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setConfirmation(null);
                  setView("write");
                }}
                data-testid="popup-write-review-btn"
              >
                <MessageSquarePlus className="size-4" strokeWidth={1.6} aria-hidden="true" />
                Write a Review
              </Button>
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
