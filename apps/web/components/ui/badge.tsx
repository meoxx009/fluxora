import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Database, FlaskConical, Radio, SlidersHorizontal } from "lucide-react";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "type-label inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 transition-colors duration-150 motion-reduce:transition-none",
  {
    variants: {
      variant: {
        neutral: "border-ice bg-surface-subtle text-ink",
        powder: "border-powder bg-powder text-obsidian",
        lime: "border-lime bg-lime text-obsidian",
        taupe: "border-taupe bg-canvas text-ink",
        live: "border-success bg-success/10 text-ink",
        cached: "border-ice bg-surface-subtle text-ink",
        sample: "border-taupe bg-canvas text-ink",
        assumption: "border-card-border-strong bg-surface-subtle text-ink",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export type ProvenanceType = "live" | "cached" | "sample" | "assumption";

const PROVENANCE_CONFIG: Record<
  ProvenanceType,
  {
    label: string;
    description: string;
    Icon: React.ComponentType<{
      className?: string;
      strokeWidth?: number;
      "aria-hidden"?: boolean;
    }>;
  }
> = {
  live: {
    label: "Live",
    description: "Fetched live from an external source",
    Icon: Radio,
  },
  cached: {
    label: "Cached",
    description: "Previously fetched and served from cache",
    Icon: Database,
  },
  sample: {
    label: "Sample data",
    description: "Example or fallback sample data, not live demand",
    Icon: FlaskConical,
  },
  assumption: {
    label: "Assumption",
    description: "Editable planning assumption, not a guarantee",
    Icon: SlidersHorizontal,
  },
};

export interface ProvenanceBadgeProps extends Omit<BadgeProps, "variant" | "children"> {
  provenance: ProvenanceType;
}

function ProvenanceBadge({ provenance, className, title, ...props }: ProvenanceBadgeProps) {
  const { label, description, Icon } = PROVENANCE_CONFIG[provenance];
  return (
    <Badge
      variant={provenance}
      data-provenance={provenance}
      title={title ?? description}
      className={className}
      {...props}
    >
      <Icon className="size-3.5 shrink-0" strokeWidth={1.5} aria-hidden={true} />
      <span>{label}</span>
    </Badge>
  );
}

export { Badge, ProvenanceBadge, badgeVariants };
