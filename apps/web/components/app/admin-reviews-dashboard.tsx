"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Check, Loader2, Mail, RefreshCw, ShieldAlert, X } from "lucide-react";

import { ReviewStarRow } from "@/components/marketing/review-submission-form";
import {
  Badge,
  Banner,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui";
import { useToast } from "@/hooks/use-toast";
import { ApiError } from "@/lib/api";
import {
  fetchAdminReviews,
  formatReviewDate,
  moderateReview,
  type AdminReview,
  type ReviewStatus,
} from "@/lib/reviews";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const ADMIN_PAGE_SIZE = 20;

const STATUS_META: Record<
  ReviewStatus,
  { label: string; emptyTitle: string; emptyReason: string }
> = {
  pending: {
    label: "Pending Reviews",
    emptyTitle: "No pending reviews",
    emptyReason: "All submitted reviews have already been moderated.",
  },
  approved: {
    label: "Approved Reviews",
    emptyTitle: "No approved reviews yet",
    emptyReason: "Approved submissions will appear here and in the public Show Reviews modal.",
  },
  rejected: {
    label: "Rejected Reviews",
    emptyTitle: "No rejected reviews",
    emptyReason: "Rejected reviews stay hidden from public endpoints and appear here for audit.",
  },
};

interface PendingConfirmAction {
  review: AdminReview;
  nextStatus: "approved" | "rejected";
}

function AdminListSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading reviews">
      {[1, 2, 3].map((n) => (
        <div key={n} className="flex flex-col gap-3 rounded-xl border border-ice bg-surface p-5">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-5 w-20" />
          </div>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ))}
    </div>
  );
}

export function AdminReviewsDashboard({ userEmail }: { userEmail: string }) {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = React.useState<ReviewStatus>("pending");
  const [items, setItems] = React.useState<AdminReview[]>([]);
  const [totalCount, setTotalCount] = React.useState<number | null>(null);
  const [hasMore, setHasMore] = React.useState(false);
  const [nextOffset, setNextOffset] = React.useState<number | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [accessDenied, setAccessDenied] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [confirmAction, setConfirmAction] = React.useState<PendingConfirmAction | null>(null);
  const [moderatingId, setModeratingId] = React.useState<string | null>(null);

  const abortRef = React.useRef<AbortController | null>(null);

  const loadTab = React.useCallback(async (tab: ReviewStatus, offset = 0, append = false) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    if (append) {
      setLoadingMore(true);
    } else {
      setLoading(true);
      setErrorMsg(null);
      setAccessDenied(false);
    }

    try {
      const supabase = createSupabaseBrowserClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const token = session?.access_token;
      if (!token) {
        setErrorMsg("Your session has expired. Please sign in again.");
        setLoading(false);
        setLoadingMore(false);
        return;
      }

      const res = await fetchAdminReviews({
        status: tab,
        accessToken: token,
        limit: ADMIN_PAGE_SIZE,
        offset,
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;

      setItems((prev) => {
        if (!append) return res.items;
        const seen = new Set(prev.map((r) => r.id));
        return [...prev, ...res.items.filter((r) => !seen.has(r.id))];
      });
      setTotalCount(res.total_count);
      setHasMore(res.has_more);
      setNextOffset(res.next_offset);
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err instanceof ApiError && err.status === 403) {
        setAccessDenied(true);
        setItems([]);
        setTotalCount(0);
      } else if (err instanceof ApiError && err.status === 401) {
        setErrorMsg("Your session is invalid or expired. Please sign in again.");
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : "Could not load reviews for moderation right now.",
        );
      }
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, []);

  React.useEffect(() => {
    const controller = new AbortController();
    abortRef.current = controller;

    void (async () => {
      try {
        const supabase = createSupabaseBrowserClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();
        const token = session?.access_token;
        if (controller.signal.aborted) return;
        if (!token) {
          setErrorMsg("Your session has expired. Please sign in again.");
          return;
        }

        const res = await fetchAdminReviews({
          status: activeTab,
          accessToken: token,
          limit: ADMIN_PAGE_SIZE,
          offset: 0,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setItems(res.items);
        setTotalCount(res.total_count);
        setHasMore(res.has_more);
        setNextOffset(res.next_offset);
      } catch (err) {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.status === 403) {
          setAccessDenied(true);
          setItems([]);
          setTotalCount(0);
        } else if (err instanceof ApiError && err.status === 401) {
          setErrorMsg("Your session is invalid or expired. Please sign in again.");
        } else {
          setErrorMsg(
            err instanceof Error ? err.message : "Could not load reviews for moderation right now.",
          );
        }
      } finally {
        if (abortRef.current === controller) {
          setLoading(false);
        }
      }
    })();

    return () => {
      controller.abort();
    };
  }, [activeTab]);

  const handleTabChange = (next: string) => {
    setActiveTab(next as ReviewStatus);
    setLoading(true);
    setErrorMsg(null);
    setAccessDenied(false);
    setItems([]);
  };

  const handleConfirmModeration = async () => {
    if (!confirmAction || moderatingId) return;
    const { review, nextStatus } = confirmAction;
    setModeratingId(review.id);

    try {
      const supabase = createSupabaseBrowserClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const token = session?.access_token;
      if (!token) {
        toast({
          variant: "destructive",
          title: "Session expired",
          description: "Please sign in again before moderating reviews.",
        });
        return;
      }

      await moderateReview({ reviewId: review.id, status: nextStatus, accessToken: token });
      setConfirmAction(null);
      setItems((prev) => prev.filter((item) => item.id !== review.id));
      setTotalCount((prev) => (typeof prev === "number" && prev > 0 ? prev - 1 : prev));
      toast({
        variant: "success",
        title: nextStatus === "approved" ? "Review approved" : "Review rejected",
        description:
          nextStatus === "approved"
            ? `"${review.full_name}" is now visible in the public Show Reviews modal.`
            : `"${review.full_name}" remains hidden from public endpoints.`,
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setAccessDenied(true);
        setConfirmAction(null);
      } else {
        toast({
          variant: "destructive",
          title: "Moderation failed",
          description: err instanceof Error ? err.message : "Please try again.",
        });
      }
    } finally {
      setModeratingId(null);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1.5">
          <Link
            href="/app"
            className="type-small inline-flex w-fit items-center gap-1.5 text-ink-muted hover:text-obsidian"
          >
            <ArrowLeft className="size-4" strokeWidth={1.6} aria-hidden="true" />
            Back to workspace
          </Link>
          <p className="type-label text-ink-muted">Protected Admin Console</p>
          <h1 className="type-h1 text-obsidian">Review Moderation</h1>
          <p className="type-small text-ink-muted">
            Signed in as <strong className="font-medium text-ink">{userEmail || "unknown"}</strong>.
            Valid reviews publish automatically; use this console to inspect, hide/reject abusive
            content, or restore hidden reviews. Enforced server-side via <code>ADMIN_EMAILS</code>.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={loading}
          onClick={() => void loadTab(activeTab, 0, false)}
        >
          <RefreshCw className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          Refresh
        </Button>
      </div>

      {accessDenied ? (
        <Card className="border-danger/30 bg-surface" data-testid="admin-access-denied">
          <CardHeader className="gap-2">
            <div className="flex items-center gap-2 text-danger">
              <ShieldAlert className="size-5" strokeWidth={1.75} aria-hidden="true" />
              <CardTitle className="font-display text-xl text-obsidian">
                Admin access required
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <p className="type-small text-ink-muted">
              This account is not authorized to view pending reviews or approve/reject submissions.
              Moderation endpoints fail closed unless <code>ADMIN_EMAILS</code> is configured on the
              backend server and matches your signed-in email.
            </p>
            <p className="text-xs text-ink-muted">
              HTTP 403 returned by server-side JWT authorization. No review data was loaded.
            </p>
          </CardContent>
          <CardFooter>
            <Button asChild variant="outline" size="sm">
              <Link href="/">Return to FLUXORA</Link>
            </Button>
          </CardFooter>
        </Card>
      ) : (
        <Tabs value={activeTab} onValueChange={handleTabChange} className="flex flex-col gap-5">
          <TabsList className="w-fit flex-wrap">
            <TabsTrigger value="pending" data-testid="admin-tab-pending">
              Pending Reviews
            </TabsTrigger>
            <TabsTrigger value="approved" data-testid="admin-tab-approved">
              Approved Reviews
            </TabsTrigger>
            <TabsTrigger value="rejected" data-testid="admin-tab-rejected">
              Rejected Reviews
            </TabsTrigger>
          </TabsList>

          {errorMsg && (
            <Banner variant="warning" title="Could not load reviews">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="type-small text-ink-muted">{errorMsg}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void loadTab(activeTab, 0, false)}
                >
                  Retry
                </Button>
              </div>
            </Banner>
          )}

          {(["pending", "approved", "rejected"] as const).map((tabKey) => (
            <TabsContent key={tabKey} value={tabKey} className="mt-0 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <p className="type-numeric text-xs font-medium text-ink-muted">
                  {totalCount !== null
                    ? `${totalCount} ${tabKey} review${totalCount === 1 ? "" : "s"}`
                    : STATUS_META[tabKey].label}
                </p>
              </div>

              {loading ? (
                <AdminListSkeleton />
              ) : items.length === 0 ? (
                <EmptyState
                  data-testid={`admin-empty-${tabKey}`}
                  title={STATUS_META[tabKey].emptyTitle}
                  reason={STATUS_META[tabKey].emptyReason}
                  guidance={
                    tabKey === "pending"
                      ? "New submissions from the footer Show Reviews modal land here automatically."
                      : undefined
                  }
                />
              ) : (
                <div className="flex flex-col gap-3">
                  {items.map((review) => {
                    const isBusy = moderatingId === review.id;
                    return (
                      <Card
                        key={review.id}
                        data-testid={`admin-review-card-${review.id}`}
                        className="border-ice bg-surface"
                      >
                        <CardHeader className="gap-2 pb-3">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="flex min-w-0 flex-col gap-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <CardTitle className="font-display text-lg text-obsidian">
                                  {review.full_name}
                                </CardTitle>
                                <Badge variant="neutral" className="tracking-normal capitalize">
                                  {review.status}
                                </Badge>
                              </div>
                              <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
                                <ReviewStarRow rating={review.rating} />
                                <span className="type-numeric">
                                  Submitted {formatReviewDate(review.created_at)}
                                </span>
                                {review.moderated_at && (
                                  <span className="type-numeric">
                                    · Moderated {formatReviewDate(review.moderated_at)}
                                  </span>
                                )}
                              </div>
                            </div>

                            <span className="inline-flex items-center gap-1.5 rounded-full border border-ice bg-linen/60 px-2.5 py-1 text-xs text-ink-muted">
                              <Mail className="size-3.5 shrink-0" aria-hidden="true" />
                              <span className="break-all">{review.email}</span>
                            </span>
                          </div>
                        </CardHeader>

                        <CardContent className="pb-4">
                          <p className="text-sm leading-relaxed whitespace-pre-line text-ink">
                            {review.review_text}
                          </p>
                        </CardContent>

                        <CardFooter className="flex flex-wrap items-center justify-end gap-2 border-t border-ice pt-3">
                          {review.status !== "rejected" && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isBusy}
                              data-testid={`reject-review-${review.id}`}
                              onClick={() => setConfirmAction({ review, nextStatus: "rejected" })}
                            >
                              <X className="size-4" strokeWidth={1.75} aria-hidden="true" />
                              Reject Review
                            </Button>
                          )}
                          {review.status !== "approved" && (
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              disabled={isBusy}
                              data-testid={`approve-review-${review.id}`}
                              onClick={() => setConfirmAction({ review, nextStatus: "approved" })}
                            >
                              <Check className="size-4" strokeWidth={1.75} aria-hidden="true" />
                              Approve Review
                            </Button>
                          )}
                        </CardFooter>
                      </Card>
                    );
                  })}

                  {hasMore && nextOffset !== null && (
                    <div className="flex justify-center pt-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={loadingMore}
                        onClick={() => void loadTab(activeTab, nextOffset, true)}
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
                </div>
              )}
            </TabsContent>
          ))}
        </Tabs>
      )}

      {/* Confirmation dialog before moderation */}
      <Dialog
        open={Boolean(confirmAction)}
        onOpenChange={(open) => {
          if (!open && !moderatingId) setConfirmAction(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirmAction?.nextStatus === "approved"
                ? "Approve this review?"
                : "Reject this review?"}
            </DialogTitle>
            <DialogDescription>
              {confirmAction?.nextStatus === "approved"
                ? `Publishing "${confirmAction.review.full_name}" makes it immediately visible inside the public Show Reviews modal (email stays private).`
                : `Rejecting "${confirmAction?.review.full_name}" keeps it hidden from public endpoints and records the moderation timestamp.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={Boolean(moderatingId)}>
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="button"
              variant={confirmAction?.nextStatus === "rejected" ? "destructive" : "primary"}
              loading={Boolean(moderatingId)}
              loadingLabel="Saving…"
              data-testid="confirm-moderation-btn"
              onClick={() => void handleConfirmModeration()}
            >
              {confirmAction?.nextStatus === "approved" ? "Confirm Approve" : "Confirm Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
