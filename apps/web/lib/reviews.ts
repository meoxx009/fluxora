import { z } from "zod";

import { getPublicEnv } from "@/lib/env";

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
    const apiBase = getPublicEnv().NEXT_PUBLIC_API_URL.replace(/\/+$/, "");
    const res = await fetch(`${apiBase}/api/v1/reviews?limit=${limit}&offset=0`, {
      method: "GET",
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { items?: PublicReview[] };
    return Array.isArray(data.items) ? data.items : [];
  } catch {
    return [];
  }
}

export async function submitCustomerReview(
  payload: ReviewSubmissionPayload,
): Promise<ReviewSubmissionResult> {
  const apiBase = getPublicEnv().NEXT_PUBLIC_API_URL.replace(/\/+$/, "");
  const res = await fetch(`${apiBase}/api/v1/reviews`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (res.status === 409) {
    throw new Error("You have already submitted this exact review.");
  }
  if (res.status === 429) {
    throw new Error("Too many submissions right now. Please try again later.");
  }
  if (!res.ok) {
    let detail = "Could not submit your review right now. Please try again.";
    try {
      const errBody = (await res.json()) as { detail?: string };
      if (typeof errBody.detail === "string" && errBody.detail.trim()) {
        detail = errBody.detail;
      }
    } catch {
      // keep safe generic message
    }
    throw new Error(detail);
  }

  return (await res.json()) as ReviewSubmissionResult;
}
