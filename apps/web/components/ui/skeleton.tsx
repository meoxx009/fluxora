import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Opacity-only loading placeholder (DESIGN_SYSTEM.md §6).
 * Animation stops under prefers-reduced-motion.
 */
function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-md bg-ice/80 motion-reduce:animate-none", className)}
      {...props}
    />
  );
}

export { Skeleton };
