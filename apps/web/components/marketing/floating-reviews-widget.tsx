"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  ArrowLeft,
  Loader2,
  MessageSquare,
  MessageSquarePlus,
  RefreshCw,
  Star,
  X,
} from "lucide-react";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Banner,
  Button,
  EmptyState,
  Skeleton,
} from "@/components/ui";
import {
  computeReviewSummary,
  fetchApprovedReviewsPage,
  formatReviewDate,
  mergeUniqueReviews,
  truncateReviewExcerpt,
  type PublicReview,
} from "@/lib/reviews";
import { cn } from "@/lib/utils";
import { ReviewStarRow, ReviewSubmissionForm } from "./review-submission-form";

const REVIEWS_PAGE_SIZE = 6;

export type ReviewsModalView = "list" | "write";

interface ReviewsWidgetContextValue {
  open: boolean;
  view: ReviewsModalView;
  items: PublicReview[];
  totalApproved: number | null;
  averageRating: number | null;
  loadingInitial: boolean;
  initialLoaded: boolean;
  error: string | null;
  hasMore: boolean;
  loadingMore: boolean;
  confirmation: string | null;
  openReviews: (initialView?: ReviewsModalView) => void;
  setOpen: (next: boolean) => void;
  setView: (next: ReviewsModalView) => void;
  dismissConfirmation: () => void;
  loadFirstPage: (force?: boolean) => void;
  loadMore: () => void;
  handleSubmitted: (message: string) => void;
}

const ReviewsWidgetContext = React.createContext<ReviewsWidgetContextValue | null>(null);

export function useReviewsWidget(): ReviewsWidgetContextValue {
  const ctx = React.useContext(ReviewsWidgetContext);
  if (!ctx) {
    throw new Error("useReviewsWidget must be used inside ReviewsWidgetProvider.");
  }
  return ctx;
}

/**
 * Shared state provider for the landing-page compact ReviewsSection and FloatingReviewsWidget.
 * Ensures a single review cache, single paginated GET /api/v1/reviews flow, and one accessible popup.
 */
export function ReviewsWidgetProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const [view, setView] = React.useState<ReviewsModalView>("list");
  const [items, setItems] = React.useState<PublicReview[]>([]);
  const [totalApproved, setTotalApproved] = React.useState<number | null>(null);
  const [averageRating, setAverageRating] = React.useState<number | null>(null);
  const [hasMore, setHasMore] = React.useState(false);
  const [nextOffset, setNextOffset] = React.useState<number | null>(null);
  const [loadingInitial, setLoadingInitial] = React.useState(true);
  const [initialLoaded, setInitialLoaded] = React.useState(false);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [confirmation, setConfirmation] = React.useState<string | null>(null);

  const inFlightRef = React.useRef(false);
  const abortRef = React.useRef<AbortController | null>(null);

  const loadFirstPage = React.useCallback(
    (force = false) => {
      if (inFlightRef.current && !force) return;
      if (initialLoaded && !force && !error) return;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      inFlightRef.current = true;
      setLoadingInitial(true);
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
          setAverageRating(page.average_rating);
          setHasMore(page.has_more);
          setNextOffset(page.next_offset);
          setInitialLoaded(true);
        })
        .catch((err) => {
          if (controller.signal.aborted) return;
          setError(
            err instanceof Error ? err.message : "Could not load approved reviews right now.",
          );
          setInitialLoaded(true);
        })
        .finally(() => {
          if (abortRef.current === controller) {
            inFlightRef.current = false;
            setLoadingInitial(false);
          }
        });
    },
    [error, initialLoaded],
  );

  // Lazy-populate approved reviews once after mount (async callbacks only — zero sync setState).
  React.useEffect(() => {
    const controller = new AbortController();
    abortRef.current = controller;
    inFlightRef.current = true;

    void fetchApprovedReviewsPage({
      limit: REVIEWS_PAGE_SIZE,
      offset: 0,
      signal: controller.signal,
    })
      .then((page) => {
        if (controller.signal.aborted) return;
        setItems(page.items);
        setTotalApproved(page.total_approved);
        setAverageRating(page.average_rating);
        setHasMore(page.has_more);
        setNextOffset(page.next_offset);
        setInitialLoaded(true);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Could not load approved reviews right now.");
        setInitialLoaded(true);
      })
      .finally(() => {
        if (abortRef.current === controller) {
          inFlightRef.current = false;
          setLoadingInitial(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, []);

  const loadMore = React.useCallback(() => {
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
        if (page.average_rating !== null) setAverageRating(page.average_rating);
        setHasMore(page.has_more);
        setNextOffset(page.next_offset);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Could not load more reviews right now.");
      })
      .finally(() => {
        if (abortRef.current === controller) {
          setLoadingMore(false);
        }
      });
  }, [hasMore, loadingMore, nextOffset]);

  const openReviews = React.useCallback(
    (initialView: ReviewsModalView = "list") => {
      setView(initialView);
      setOpen(true);
      if (!initialLoaded || error) {
        loadFirstPage(true);
      }
    },
    [error, initialLoaded, loadFirstPage],
  );

  const handleSubmitted = React.useCallback((message: string) => {
    // Do NOT append pending review to items — moderation approval is required first.
    setConfirmation(message);
    setView("list");
  }, []);

  const dismissConfirmation = React.useCallback(() => {
    setConfirmation(null);
  }, []);

  const value = React.useMemo<ReviewsWidgetContextValue>(
    () => ({
      open,
      view,
      items,
      totalApproved,
      averageRating,
      loadingInitial,
      initialLoaded,
      error,
      hasMore,
      loadingMore,
      confirmation,
      openReviews,
      setOpen,
      setView,
      dismissConfirmation,
      loadFirstPage,
      loadMore,
      handleSubmitted,
    }),
    [
      averageRating,
      confirmation,
      dismissConfirmation,
      error,
      handleSubmitted,
      hasMore,
      initialLoaded,
      items,
      loadFirstPage,
      loadMore,
      loadingInitial,
      loadingMore,
      open,
      openReviews,
      totalApproved,
      view,
    ],
  );

  return <ReviewsWidgetContext.Provider value={value}>{children}</ReviewsWidgetContext.Provider>;
}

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
 * Floating bottom-right Reviews launcher + accessible FAQ-style expandable popup (mobile bottom sheet).
 * - Opens immediately without blocking on API calls.
 * - Strictly renders approved reviews from GET /api/v1/reviews (zero emails, zero pending rows).
 */
export function FloatingReviewsWidget() {
  const {
    open,
    view,
    items,
    totalApproved,
    averageRating,
    loadingInitial,
    error,
    hasMore,
    loadingMore,
    confirmation,
    openReviews,
    setOpen,
    setView,
    dismissConfirmation,
    loadFirstPage,
    loadMore,
    handleSubmitted,
  } = useReviewsWidget();

  const summary = React.useMemo(
    () => computeReviewSummary(items, totalApproved, averageRating),
    [averageRating, items, totalApproved],
  );

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      {/* Fixed floating pill launcher respecting mobile safe-area insets */}
      <button
        type="button"
        onClick={() => openReviews("list")}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-testid="floating-reviews-launcher"
        className="fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-40 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-ice bg-canvas px-4 py-2 text-sm font-semibold text-obsidian shadow-lg transition-[transform,box-shadow,border-color] duration-150 ease-out hover:-translate-y-0.5 hover:border-obsidian/30 hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-obsidian active:scale-[0.97] motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100 sm:right-6 sm:bottom-6"
      >
        <span
          aria-hidden="true"
          className="inline-block size-2 shrink-0 rounded-full bg-lime ring-1 ring-obsidian/45"
        />
        <MessageSquare
          className="size-4 shrink-0 text-obsidian"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <span>Reviews</span>
        {summary.totalApproved > 0 && (
          <span className="rounded-full bg-powder/55 px-1.5 py-0.5 font-mono-num text-[11px] leading-none font-bold text-obsidian">
            {summary.totalApproved}
          </span>
        )}
      </button>

      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-obsidian/50 backdrop-blur-[1px] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 motion-reduce:animate-none" />
        <DialogPrimitive.Content
          data-testid="reviews-popup-dialog"
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-ice bg-canvas text-ink shadow-2xl duration-200",
            "pb-[env(safe-area-inset-bottom)]",
            "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-bottom-4",
            "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-4",
            "sm:inset-auto sm:top-1/2 sm:left-1/2 sm:max-h-[80vh] sm:w-[calc(100%-2rem)] sm:max-w-[700px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:pb-0",
            "sm:data-[state=closed]:slide-out-to-bottom-0 sm:data-[state=closed]:zoom-out-95",
            "sm:data-[state=open]:slide-in-from-bottom-0 sm:data-[state=open]:zoom-in-95",
            "motion-reduce:animate-none",
          )}
        >
          {/* Mobile sheet grabber handle */}
          <div
            aria-hidden="true"
            className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-ice sm:hidden"
          />

          {/* Modal header */}
          <div className="flex items-start justify-between gap-3 border-b border-ice px-5 pt-4 pb-4 sm:px-6 sm:pt-5">
            <div className="flex min-w-0 flex-col gap-1">
              <DialogPrimitive.Title className="font-display text-xl leading-snug font-bold text-obsidian sm:text-2xl">
                {view === "write" ? "Write a Review" : "Community Reviews"}
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="type-small text-ink-muted">
                {view === "write"
                  ? "Submissions go through moderation before public display. Emails stay private."
                  : "Moderated founder feedback — expand any review to read the full note."}
              </DialogPrimitive.Description>
            </div>
            <DialogPrimitive.Close
              aria-label="Close reviews dialog"
              data-testid="reviews-popup-close"
              className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-ice bg-canvas text-ink-muted transition-colors hover:bg-surface-subtle hover:text-obsidian focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-obsidian motion-reduce:transition-none"
            >
              <X className="size-4" strokeWidth={1.75} aria-hidden="true" />
            </DialogPrimitive.Close>
          </div>

          {/* Summary & action toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ice bg-linen/45 px-5 py-3 sm:px-6">
            {view === "list" ? (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <Star
                      className={cn(
                        "size-4",
                        summary.averageRating !== null
                          ? "fill-obsidian text-obsidian"
                          : "fill-transparent text-ink-muted",
                      )}
                      strokeWidth={1.6}
                      aria-hidden="true"
                    />
                    <span className="font-mono-num text-sm font-bold text-obsidian">
                      {summary.averageRating !== null
                        ? `${summary.averageRating.toFixed(1)} / 5`
                        : "No ratings yet"}
                    </span>
                  </div>
                  <span aria-hidden="true" className="h-4 w-px bg-ice" />
                  <span className="type-numeric text-xs font-medium text-ink-muted">
                    {summary.totalApproved} approved review
                    {summary.totalApproved === 1 ? "" : "s"}
                  </span>
                </div>

                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    dismissConfirmation();
                    setView("write");
                  }}
                  data-testid="popup-write-review-btn"
                >
                  <MessageSquarePlus className="size-4" strokeWidth={1.6} aria-hidden="true" />
                  Write a Review
                </Button>
              </>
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

          {/* Scrollable popup body */}
          <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">
            {view === "write" ? (
              <ReviewSubmissionForm
                idPrefix="popup-review"
                onSubmitted={handleSubmitted}
                onCancel={() => setView("list")}
              />
            ) : (
              <div className="flex flex-col gap-4">
                {confirmation && (
                  <Banner
                    variant="info"
                    title="Submitted for moderation"
                    data-testid="review-submission-confirmation"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <p className="type-small text-ink-muted">{confirmation}</p>
                      <button
                        type="button"
                        onClick={dismissConfirmation}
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
                    title="Could not load approved reviews"
                    data-testid="reviews-error-state"
                  >
                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                      <p className="type-small text-ink-muted">{error}</p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => loadFirstPage(true)}
                        data-testid="reviews-retry-btn"
                      >
                        <RefreshCw className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                        Retry
                      </Button>
                    </div>
                  </Banner>
                )}

                {loadingInitial && items.length === 0 ? (
                  <ReviewListSkeleton />
                ) : items.length === 0 && !error ? (
                  <EmptyState
                    compact
                    data-testid="popup-reviews-empty-state"
                    icon={<MessageSquare className="size-4" strokeWidth={1.5} />}
                    title="No approved reviews yet"
                    reason="Reviews are published only after moderation — FLUXORA never displays fabricated testimonials or pending submissions."
                    guidance="Tried the planner or simulator? Share your honest experience to help other founders."
                    action={
                      <Button type="button" size="sm" onClick={() => setView("write")}>
                        <MessageSquarePlus
                          className="size-4"
                          strokeWidth={1.6}
                          aria-hidden="true"
                        />
                        Write a Review
                      </Button>
                    }
                  />
                ) : items.length > 0 ? (
                  <>
                    <Accordion type="single" collapsible className="flex flex-col gap-2.5">
                      {items.map((review) => (
                        <AccordionItem
                          key={review.id}
                          value={review.id}
                          data-testid={`review-accordion-item-${review.id}`}
                          className="rounded-xl border border-ice bg-surface px-4 transition-colors duration-150 last:border-b data-[state=open]:border-obsidian/35 data-[state=open]:bg-linen/30 motion-reduce:transition-none"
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
                                  {truncateReviewExcerpt(review.review_text, 88)}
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
                          onClick={loadMore}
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
                            "Load more reviews"
                          )}
                        </Button>
                      </div>
                    )}
                  </>
                ) : null}
              </div>
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
