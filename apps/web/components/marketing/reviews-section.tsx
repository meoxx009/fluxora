"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, Loader2, MessageSquarePlus, Star } from "lucide-react";

import { useHydratedReducedMotion } from "@/components/motion/use-hydrated-reduced-motion";
import {
  Banner,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Input,
  Skeleton,
} from "@/components/ui";
import {
  fetchApprovedReviews,
  formatReviewDate,
  reviewSubmissionSchema,
  sanitizeReviewInput,
  submitCustomerReview,
  truncateReviewExcerpt,
  type PublicReview,
} from "@/lib/reviews";
import { cn } from "@/lib/utils";

const AUTO_SLIDE_MS = 7000;

function StarRow({ rating }: { rating: number }) {
  return (
    <div role="img" className="flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((value) => (
        <Star
          key={value}
          className={cn(
            "size-3.5",
            value <= rating ? "fill-ink text-ink" : "fill-transparent text-ice",
          )}
          strokeWidth={1.5}
          aria-hidden="true"
        />
      ))}
    </div>
  );
}

export function ReviewsSection() {
  const reducedMotion = useHydratedReducedMotion();
  const [reviews, setReviews] = React.useState<PublicReview[]>([]);
  const [loadingList, setLoadingList] = React.useState(true);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [paused, setPaused] = React.useState(false);
  const [dialogOpen, setDialogOpen] = React.useState(false);

  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [rating, setRating] = React.useState(5);
  const [reviewText, setReviewText] = React.useState("");
  const [honeypot, setHoneypot] = React.useState("");

  const [submitting, setSubmitting] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    void fetchApprovedReviews(12).then((items) => {
      if (!cancelled) {
        setReviews(items);
        setLoadingList(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  React.useEffect(() => {
    if (reducedMotion || paused || dialogOpen || reviews.length <= 1) return;
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % reviews.length);
    }, AUTO_SLIDE_MS);
    return () => window.clearInterval(id);
  }, [dialogOpen, paused, reducedMotion, reviews.length]);

  const handlePrev = () => {
    if (reviews.length <= 1) return;
    setActiveIndex((prev) => (prev - 1 + reviews.length) % reviews.length);
  };

  const handleNext = () => {
    if (reviews.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % reviews.length);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFieldErrors({});
    setSubmitError(null);
    setSubmitSuccess(null);

    const parsed = reviewSubmissionSchema.safeParse({
      full_name: sanitizeReviewInput(fullName),
      email: email.trim().toLowerCase(),
      rating,
      review_text: sanitizeReviewInput(reviewText),
      website: honeypot,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitCustomerReview(parsed.data);
      setSubmitSuccess(res.message);
      setFullName("");
      setEmail("");
      setRating(5);
      setReviewText("");
      setHoneypot("");
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Could not submit your review right now.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const activeReview = reviews[activeIndex] ?? null;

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
            {loadingList ? (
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
                {reviews.length > 1 ? (
                  <button
                    type="button"
                    onClick={handleNext}
                    aria-label="Show next approved review"
                    className="flex w-full cursor-pointer flex-col gap-1.5 rounded-lg border border-ice bg-surface px-4 py-3 text-left transition-colors hover:bg-cotton/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <StarRow rating={activeReview.rating} />
                      <span className="type-numeric text-[11px] text-ink-muted">
                        {activeReview.full_name} · {formatReviewDate(activeReview.created_at)}
                      </span>
                    </div>
                    <p className="text-sm leading-snug text-ink">
                      &ldquo;{truncateReviewExcerpt(activeReview.review_text, 140)}&rdquo;
                    </p>
                  </button>
                ) : (
                  <article className="flex flex-col gap-1.5 rounded-lg border border-ice bg-surface px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <StarRow rating={activeReview.rating} />
                      <span className="type-numeric text-[11px] text-ink-muted">
                        {activeReview.full_name} · {formatReviewDate(activeReview.created_at)}
                      </span>
                    </div>
                    <p className="text-sm leading-snug text-ink">
                      &ldquo;{truncateReviewExcerpt(activeReview.review_text, 140)}&rdquo;
                    </p>
                  </article>
                )}

                {reviews.length > 1 && (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {reviews.map((item, idx) => (
                        <button
                          key={item.id}
                          type="button"
                          aria-label={`Show review ${idx + 1} of ${reviews.length}`}
                          aria-current={idx === activeIndex ? "true" : undefined}
                          onClick={() => setActiveIndex(idx)}
                          className={cn(
                            "h-1.5 rounded-full transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none",
                            idx === activeIndex ? "w-5 bg-ink" : "w-1.5 bg-ice hover:bg-ink-muted",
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

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-10 shrink-0 self-start lg:self-center"
              data-testid="open-review-modal-btn"
            >
              <MessageSquarePlus className="size-4" strokeWidth={1.5} aria-hidden="true" />
              Leave a review
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Leave a review</DialogTitle>
              <DialogDescription>
                Submissions go to moderation before display. Your email stays private and is never
                shown publicly.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4" noValidate>
              {/* Hidden spam honeypot */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="review-website">Website</label>
                <input
                  id="review-website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="type-small font-medium text-ink">Star rating</span>
                <div className="flex items-center gap-1" role="radiogroup" aria-label="Star rating">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={rating === value}
                      aria-label={`${value} star${value === 1 ? "" : "s"}`}
                      onClick={() => setRating(value)}
                      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-ice bg-surface hover:bg-linen focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                    >
                      <Star
                        className={cn(
                          "size-5",
                          value <= rating ? "fill-ink text-ink" : "fill-transparent text-ink-muted",
                        )}
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
                {fieldErrors.rating && <p className="text-xs text-danger">{fieldErrors.rating}</p>}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <label htmlFor="review-full-name" className="type-small font-medium text-ink">
                    Full name
                  </label>
                  <Input
                    id="review-full-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your name"
                    maxLength={80}
                    required
                  />
                  {fieldErrors.full_name && (
                    <p className="text-xs text-danger">{fieldErrors.full_name}</p>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="review-email" className="type-small font-medium text-ink">
                    Email <span className="text-xs font-normal text-ink-muted">(private)</span>
                  </label>
                  <Input
                    id="review-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.in"
                    maxLength={254}
                    required
                  />
                  {fieldErrors.email && <p className="text-xs text-danger">{fieldErrors.email}</p>}
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="review-text" className="type-small font-medium text-ink">
                    Your review
                  </label>
                  <span className="type-numeric text-xs text-ink-muted">
                    {reviewText.length}/1000
                  </span>
                </div>
                <textarea
                  id="review-text"
                  rows={4}
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  placeholder="What worked well, or what should we improve?"
                  maxLength={1000}
                  required
                  className="w-full rounded-md border border-ice bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                />
                {fieldErrors.review_text && (
                  <p className="text-xs text-danger">{fieldErrors.review_text}</p>
                )}
              </div>

              {submitError && (
                <Banner variant="warning" title="Could not submit review">
                  <p className="type-small text-ink-muted">{submitError}</p>
                </Banner>
              )}

              {submitSuccess && (
                <Banner variant="info" title="Review submitted for moderation">
                  <p className="type-small text-ink-muted">{submitSuccess}</p>
                </Banner>
              )}

              <Button type="submit" disabled={submitting} className="min-h-11 self-start">
                {submitting ? (
                  <>
                    <Loader2
                      className="size-4 animate-spin motion-reduce:animate-none"
                      aria-hidden="true"
                    />
                    Submitting…
                  </>
                ) : (
                  "Submit review"
                )}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </section>
  );
}
