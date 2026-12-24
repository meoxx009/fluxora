import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { AlertTriangle, FlaskConical, Info, OctagonAlert } from "lucide-react";

import { cn } from "@/lib/utils";

const bannerVariants = cva(
  "flex w-full flex-col gap-3 rounded-lg border px-4 py-3 text-ink sm:flex-row sm:items-center sm:justify-between",
  {
    variants: {
      variant: {
        info: "border-powder bg-powder/20",
        warning: "border-warning bg-surface-subtle",
        danger: "border-danger bg-danger/10",
        demo: "border-taupe bg-surface-subtle",
      },
    },
    defaultVariants: {
      variant: "info",
    },
  },
);

const BANNER_ICON = {
  info: Info,
  warning: AlertTriangle,
  danger: OctagonAlert,
  demo: FlaskConical,
} as const;

export interface BannerProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof bannerVariants> {
  title?: string;
  action?: React.ReactNode;
}

function Banner({ className, variant = "info", title, action, children, ...props }: BannerProps) {
  const resolvedVariant = variant ?? "info";
  const Icon = BANNER_ICON[resolvedVariant];
  const role = resolvedVariant === "danger" ? "alert" : "status";

  return (
    <div
      role={role}
      className={cn(bannerVariants({ variant: resolvedVariant }), className)}
      {...props}
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border border-ice bg-surface">
          <Icon className="size-4 text-ink" strokeWidth={1.5} aria-hidden="true" />
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          {title && <p className="type-small font-semibold text-ink">{title}</p>}
          <div className="type-small text-ink">{children}</div>
        </div>
      </div>
      {action && <div className="shrink-0 pl-11 sm:pl-0">{action}</div>}
    </div>
  );
}

export interface DemoModeBannerProps extends Omit<BannerProps, "variant" | "title" | "children"> {
  message?: string;
}

function DemoModeBanner({
  message = "You are exploring the Jaipur perfume example with offline sample data. Figures are estimates, not guarantees.",
  ...props
}: DemoModeBannerProps) {
  return (
    <Banner variant="demo" title="Demo mode — sample data." data-demo-banner="true" {...props}>
      {message}
    </Banner>
  );
}

export { Banner, DemoModeBanner, bannerVariants };
