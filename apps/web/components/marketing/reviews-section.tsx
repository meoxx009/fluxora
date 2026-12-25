"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, Loader2, Star } from "lucide-react";

import { useHydratedReducedMotion } from "@/components/motion/use-hydrated-reduced-motion";
import {
  Badge,
  Banner,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
} from "@/components/ui";
import {
  fetchApprovedReviews,
  formatReviewDate,
  reviewSubmissionSchema,
  sanitizeReviewInput,
  submitCustomerReview,
  type PublicReview,
} from "@/lib/reviews";
import { cn } from "@/lib/utils";

const AUTO_SLIDE_MS = 6000;

function StarRow({ rating }: { rating: number }) {
  return (
    <div role="img" className="flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((value) => (
        <Star
          key={value}
          className={cn(
            "size-4",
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
    if (reducedMotion || paused || reviews.length <= 1) return;
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % reviews.length);
    }, AUTO_SLIDE_MS);
    return () => window.clearInterval(id);
  }, [paused, reducedMotion, reviews.length]);

  const handlePrev = () => {
    if (reviews.length === 0) return;
    setActiveIndex((prev) => (prev - 1 + reviews.length) % reviews.length);
  };

  const handleNext = () => {
    if (reviews.length === 0) return;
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
      className="border-t border-ice bg-canvas py-16 md:py-24"
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-2 text-center">
          <p className="type-label text-ink-muted">Community feedback</p>
          <h2 id="reviews-heading" className="type-h2 text-ink">
            Honest reviews, moderated before display
          </h2>
          <p className="type-body mx-auto max-w-2xl text-ink-muted">
            Every review is checked before appearing publicly. Email addresses stay private and are
            never shown on the site.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Approved Reviews Carousel */}
          <div
            className="flex flex-col gap-4 lg:col-span-6"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
          >
            <Card className="flex h-full flex-col justify-between border-card-border bg-linen/50">
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
                <div className="flex items-center gap-2">
                  <CardTitle className="font-display text-lg text-ink">Approved reviews</CardTitle>
                  <Badge variant="neutral" className="type-numeric tracking-normal normal-case">
                    {reviews.length}
                  </Badge>
                </div>
                {reviews.length > 1 && (
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="secondary"
                      size="icon"
                      aria-label="Previous review"
                      onClick={handlePrev}
                    >
                      <ChevronLeft className="size-4" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="icon"
                      aria-label="Next review"
                      onClick={handleNext}
                    >
                      <ChevronRight className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                )}
              </CardHeader>

              <CardContent className="flex flex-1 flex-col justify-center gap-4">
                {loadingList ? (
                  <p className="type-small text-ink-muted">Loading approved reviews…</p>
                ) : !activeReview ? (
                  <div
                    className="rounded-lg border border-dashed border-ice bg-surface p-6 text-center"
                    data-testid="reviews-empty-state"
                  >
                    <p className="font-display text-base font-semibold text-ink">
                      No approved reviews yet
                    </p>
                    <p className="mt-1 text-xs text-ink-muted">
                      We never show fabricated testimonials. Share your honest experience using the
                      form — approved reviews will slide here automatically.
                    </p>
                  </div>
                ) : (
                  <article
                    key={activeReview.id}
                    className="flex flex-col gap-3 rounded-lg border border-ice bg-surface p-5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <StarRow rating={activeReview.rating} />
                      <span className="type-numeric text-xs text-ink-muted">
                        {formatReviewDate(activeReview.created_at)}
                      </span>
                    </div>
                    <p className="type-body text-ink">&ldquo;{activeReview.review_text}&rdquo;</p>
                    <p className="text-xs font-semibold text-ink-muted">
                      — {activeReview.full_name}
                    </p>
                  </article>
                )}

                {reviews.length > 1 && (
                  <div className="flex items-center justify-center gap-1.5">
                    {reviews.map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        aria-label={`Show review ${idx + 1}`}
                        onClick={() => setActiveIndex(idx)}
                        className={cn(
                          "h-2 rounded-full transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
                          idx === activeIndex ? "w-6 bg-ink" : "w-2 bg-ice hover:bg-ink-muted",
                        )}
                      />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Review Submission Form */}
          <Card className="border-card-border bg-surface lg:col-span-6">
            <CardHeader>
              <CardTitle className="font-display text-lg text-ink">Leave a review</CardTitle>
              <CardDescription>
                Submissions go to moderation before display. Your email is kept private.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => void handleSubmit(e)}
                className="flex flex-col gap-4"
                noValidate
              >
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
                  <div
                    className="flex items-center gap-1"
                    role="radiogroup"
                    aria-label="Star rating"
                  >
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
                            value <= rating
                              ? "fill-ink text-ink"
                              : "fill-transparent text-ink-muted",
                          )}
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      </button>
                    ))}
                  </div>
                  {fieldErrors.rating && (
                    <p className="text-xs text-danger">{fieldErrors.rating}</p>
                  )}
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
                    {fieldErrors.email && (
                      <p className="text-xs text-danger">{fieldErrors.email}</p>
                    )}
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
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}
