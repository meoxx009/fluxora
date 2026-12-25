"use client";

import * as React from "react";
import { Loader2, Star } from "lucide-react";

import { Banner, Button, Input } from "@/components/ui";
import {
  REVIEW_SUBMITTED_MESSAGE,
  reviewSubmissionSchema,
  sanitizeReviewInput,
  submitCustomerReview,
  type ReviewSubmissionResult,
} from "@/lib/reviews";
import { cn } from "@/lib/utils";

export function ReviewStarRow({ rating, size = "sm" }: { rating: number; size?: "sm" | "md" }) {
  return (
    <div
      role="img"
      className="flex shrink-0 items-center gap-0.5"
      aria-label={`${rating} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((value) => (
        <Star
          key={value}
          className={cn(
            size === "md" ? "size-4" : "size-3.5",
            value <= rating ? "fill-ink text-ink" : "fill-transparent text-ice",
          )}
          strokeWidth={1.5}
          aria-hidden="true"
        />
      ))}
    </div>
  );
}

export interface ReviewSubmissionFormProps {
  idPrefix?: string;
  onSubmitted?: (result: ReviewSubmissionResult) => void;
  onCancel?: () => void;
}

/**
 * Validated review submission form rendered inside the footer "Show Reviews" modal.
 * Submits to POST /api/v1/reviews; the backend determines status='approved' after spam/input checks.
 */
export function ReviewSubmissionForm({
  idPrefix = "review",
  onSubmitted,
  onCancel,
}: ReviewSubmissionFormProps) {
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [rating, setRating] = React.useState(5);
  const [reviewText, setReviewText] = React.useState("");
  const [honeypot, setHoneypot] = React.useState("");

  const [submitting, setSubmitting] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = React.useState<string | null>(null);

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
      const result = await submitCustomerReview(parsed.data);
      setFullName("");
      setEmail("");
      setRating(5);
      setReviewText("");
      setHoneypot("");
      if (onSubmitted) {
        onSubmitted(result);
      } else {
        setSubmitSuccess(result.message || REVIEW_SUBMITTED_MESSAGE);
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Could not submit your review right now.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4" noValidate>
      {/* Hidden spam honeypot */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor={`${idPrefix}-website`}>Website</label>
        <input
          id={`${idPrefix}-website`}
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
          className="flex flex-wrap items-center gap-1.5"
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
              className={cn(
                "inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg border bg-surface transition-colors hover:bg-linen focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none",
                value <= rating ? "border-obsidian/40" : "border-ice",
              )}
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
          <label htmlFor={`${idPrefix}-full-name`} className="type-small font-medium text-ink">
            Full name
          </label>
          <Input
            id={`${idPrefix}-full-name`}
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your name"
            maxLength={80}
            required
          />
          {fieldErrors.full_name && <p className="text-xs text-danger">{fieldErrors.full_name}</p>}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor={`${idPrefix}-email`} className="type-small font-medium text-ink">
            Email <span className="text-xs font-normal text-ink-muted">(private)</span>
          </label>
          <Input
            id={`${idPrefix}-email`}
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
          <label htmlFor={`${idPrefix}-text`} className="type-small font-medium text-ink">
            Your review
          </label>
          <span className="type-numeric text-xs text-ink-muted">{reviewText.length}/1000</span>
        </div>
        <textarea
          id={`${idPrefix}-text`}
          rows={4}
          value={reviewText}
          onChange={(e) => setReviewText(e.target.value)}
          placeholder="What worked well, or what should we improve?"
          maxLength={1000}
          required
          className="w-full rounded-lg border border-ice bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        />
        {fieldErrors.review_text && (
          <p className="text-xs text-danger">{fieldErrors.review_text}</p>
        )}
      </div>

      <p className="text-xs text-ink-muted">
        Valid reviews publish immediately after spam and safety checks. Your email address stays
        private and is never displayed publicly.
      </p>

      {submitError && (
        <Banner variant="warning" title="Could not submit review">
          <p className="type-small text-ink-muted">{submitError}</p>
        </Banner>
      )}

      {submitSuccess && (
        <Banner variant="info" title="Review published">
          <p className="type-small text-ink-muted">{submitSuccess}</p>
        </Banner>
      )}

      <div className="flex flex-wrap items-center gap-2.5">
        <Button type="submit" disabled={submitting} className="min-h-11">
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
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} className="min-h-11">
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
