import { z } from "zod";

import { ApiError, apiRequest } from "@/lib/api";

export type ReviewStatus = "pending" | "approved" | "rejected";

export interface PublicReview {
  id: string;
  full_name: string;
  rating: number;
  review_text: string;
  created_at: string;
}

export interface AdminReview extends PublicReview {
  email: string;
  status: ReviewStatus;
  moderated_at: string | null;
}

export interface AdminReviewListResponse {
  items: AdminReview[];
  status: ReviewStatus;
  total_count: number | null;
  total_returned: number;
  limit: number;
  offset: number;
  has_more: boolean;
  next_offset: number | null;
}

export interface ReviewModerationResult {
  id: string;
  status: "approved" | "rejected";
  moderated_at: string;
}

export interface PublicReviewsPage {
  items: PublicReview[];
  total_returned: number;
  total_approved: number | null;
  average_rating: number | null;
  limit: number;
  offset: number;
  has_more: boolean;
  next_offset: number | null;
}

export interface ReviewSummary {
  totalApproved: number;
  averageRating: number | null;
}

export const REVIEW_SUBMITTED_MESSAGE = "Your review has been published successfully!";

export interface ReviewSubmissionPayload {
  full_name: string;
  email: string;
  rating: number;
  review_text: string;
  website?: string;
}

export interface ReviewSubmissionResult {
  id: string;
  status: ReviewStatus;
  message: string;
  review?: PublicReview | null;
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

export function computeReviewSummary(
  items: readonly PublicReview[],
  totalApproved?: number | null,
  averageRating?: number | null,
): ReviewSummary {
  const safeCount =
    typeof totalApproved === "number" && Number.isFinite(totalApproved) && totalApproved >= 0
      ? Math.max(totalApproved, items.length)
      : items.length;

  if (typeof averageRating === "number" && Number.isFinite(averageRating) && averageRating > 0) {
    return {
      totalApproved: safeCount,
      averageRating: Math.round(averageRating * 10) / 10,
    };
  }

  if (items.length === 0) {
    return { totalApproved: safeCount, averageRating: null };
  }

  const sum = items.reduce((acc, item) => acc + item.rating, 0);
  return {
    totalApproved: safeCount,
    averageRating: Math.round((sum / items.length) * 10) / 10,
  };
}

export function mergeUniqueReviews(
  existing: readonly PublicReview[],
  incoming: readonly PublicReview[],
): PublicReview[] {
  const seen = new Set(existing.map((r) => r.id));
  const merged = [...existing];
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

export async function fetchApprovedReviewsPage(opts?: {
  limit?: number;
  offset?: number;
  signal?: AbortSignal;
}): Promise<PublicReviewsPage> {
  const limit = opts?.limit ?? 6;
  const offset = opts?.offset ?? 0;
  const data = await apiRequest<Partial<PublicReviewsPage>>(
    `/api/v1/reviews?limit=${limit}&offset=${offset}`,
    { method: "GET", timeoutMs: 8000, retries: 1, externalSignal: opts?.signal },
  );
  const items = Array.isArray(data.items) ? data.items : [];
  return {
    items,
    total_returned: typeof data.total_returned === "number" ? data.total_returned : items.length,
    total_approved: typeof data.total_approved === "number" ? data.total_approved : null,
    average_rating: typeof data.average_rating === "number" ? data.average_rating : null,
    limit: typeof data.limit === "number" ? data.limit : limit,
    offset: typeof data.offset === "number" ? data.offset : offset,
    has_more: Boolean(data.has_more),
    next_offset: typeof data.next_offset === "number" ? data.next_offset : null,
  };
}

export async function fetchApprovedReviews(limit = 12): Promise<PublicReview[]> {
  try {
    const page = await fetchApprovedReviewsPage({ limit, offset: 0 });
    return page.items;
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

export async function fetchAdminReviews(opts: {
  status: ReviewStatus;
  accessToken: string;
  limit?: number;
  offset?: number;
  signal?: AbortSignal;
}): Promise<AdminReviewListResponse> {
  const limit = opts.limit ?? 20;
  const offset = opts.offset ?? 0;
  return apiRequest<AdminReviewListResponse>(
    `/api/v1/reviews/admin?status=${encodeURIComponent(opts.status)}&limit=${limit}&offset=${offset}`,
    {
      method: "GET",
      accessToken: opts.accessToken,
      timeoutMs: 10000,
      retries: 0,
      externalSignal: opts.signal,
    },
  );
}

export async function moderateReview(opts: {
  reviewId: string;
  status: "approved" | "rejected";
  accessToken: string;
}): Promise<ReviewModerationResult> {
  return apiRequest<ReviewModerationResult>(
    `/api/v1/reviews/${encodeURIComponent(opts.reviewId)}/moderate`,
    {
      method: "PATCH",
      accessToken: opts.accessToken,
      timeoutMs: 10000,
      retries: 0,
      body: JSON.stringify({ status: opts.status }),
    },
  );
}
