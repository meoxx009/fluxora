import * as React from "react";

import { cn } from "@/lib/utils";

export interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: React.ReactNode;
  title: string;
  /** 1. Why the section is empty. */
  reason: React.ReactNode;
  /** 2. What the user can do. */
  guidance?: React.ReactNode;
  /** 3. Next available action (button or link). */
  action?: React.ReactNode;
  /** Compact variant for cards, side panels, and embedded chart slots. */
  compact?: boolean;
}

/**
 * Consistent, honest empty state enforcing FLUXORA's 3-part UX contract:
 * 1) Why it is empty, 2) What the user can do, 3) Next available action.
 * Never displays fabricated placeholder metrics or treats unavailable data as zero.
 */
export function EmptyState({
  icon,
  title,
  reason,
  guidance,
  action,
  compact = false,
  className,
  ...props
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col rounded-xl border border-dashed border-ice bg-linen/45 text-left",
        compact ? "gap-2 p-4" : "gap-3 p-6",
        className,
      )}
      {...props}
    >
      <div className="flex items-start gap-3">
        {icon && (
          <span
            aria-hidden="true"
            className={cn(
              "mt-0.5 inline-flex shrink-0 items-center justify-center rounded-lg border border-ice bg-surface text-ink-muted",
              compact ? "size-8" : "size-10",
            )}
          >
            {icon}
          </span>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h3
            className={cn(
              "font-display font-semibold text-ink",
              compact ? "text-sm leading-snug" : "text-xl leading-snug",
            )}
          >
            {title}
          </h3>
          <p className={cn("text-ink-muted", compact ? "text-xs leading-relaxed" : "type-small")}>
            {reason}
          </p>
          {guidance && (
            <p className={cn("text-ink-muted", compact ? "text-xs leading-relaxed" : "type-small")}>
              {guidance}
            </p>
          )}
        </div>
      </div>

      {action && (
        <div
          className={cn(
            "flex flex-wrap items-center gap-2.5",
            icon && (compact ? "pl-11" : "pl-[52px]"),
          )}
        >
          {action}
        </div>
      )}
    </div>
  );
}
