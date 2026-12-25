import { z } from "zod";

import { ApiError, apiRequest } from "@/lib/api";

export interface PublicReview {
  id: string;
  full_name: string;
  rating: number;
  review_text: string;
  created_at: string;
}

export interface ReviewSubmissionPayload {
  full_name: string;
  email: string;
  rating: number;
  review_text: string;
  website?: string;
}

export interface ReviewSubmissionResult {
  id: string;
  status: "pending";
  message: string;
}

export const reviewSubmissionSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Enter your full name (at least 2 characters).")
    .max(80, "Full name must be 80 characters or fewer."),
  email: z
    .string()
    .trim()
    .email("Enter a valid email address.")
    .max(254, "Email address is too long."),
  rating: z
    .number()
    .int("Choose a whole star rating from 1 to 5.")
    .min(1, "Select at least 1 star.")
    .max(5, "Select at most 5 stars."),
  review_text: z
    .string()
    .trim()
    .min(10, "Write at least 10 characters so your feedback is helpful.")
    .max(1000, "Keep your review under 1,000 characters."),
  website: z.string().max(200).optional(),
});

export function sanitizeReviewInput(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function truncateReviewExcerpt(raw: string, maxLength = 140): string {
  const cleaned = sanitizeReviewInput(raw);
  if (cleaned.length <= maxLength) return cleaned;
  const sliced = cleaned.slice(0, maxLength);
  const lastSpace = sliced.lastIndexOf(" ");
  const boundary = lastSpace > Math.floor(maxLength * 0.6) ? lastSpace : maxLength;
  return `${sliced.slice(0, boundary).trimEnd()}…`;
}

export function formatReviewDate(isoDate: string): string {
  const parsed = Date.parse(isoDate);
  if (!Number.isFinite(parsed)) return isoDate;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(parsed));
}

export async function fetchApprovedReviews(limit = 12): Promise<PublicReview[]> {
  try {
    const data = await apiRequest<{ items?: PublicReview[] }>(
      `/api/v1/reviews?limit=${limit}&offset=0`,
      { method: "GET", timeoutMs: 8000, retries: 1 },
    );
    return Array.isArray(data.items) ? data.items : [];
  } catch {
    return [];
  }
}

export async function submitCustomerReview(
  payload: ReviewSubmissionPayload,
): Promise<ReviewSubmissionResult> {
  try {
    return await apiRequest<ReviewSubmissionResult>("/api/v1/reviews", {
      method: "POST",
      timeoutMs: 12000,
      body: JSON.stringify(payload),
    });
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.status === 409) {
        throw new Error("You have already submitted this exact review.");
      }
      if (err.kind === "rate_limited") {
        throw new Error("Too many submissions right now. Please try again later.");
      }
      throw new Error(err.message);
    }
    throw new Error("Could not submit your review right now. Please try again.");
  }
}
