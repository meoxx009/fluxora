"use client";

import { formatInr } from "@/lib/finance";

export interface SimulatorRangeBarProps {
  p10Profit: number;
  p50Profit: number;
  p90Profit: number;
}

/**
 * Horizontal P10 / P50 / P90 profit range bar.
 * Always shows explicit labels and percentile footnote (Decision 11 / PRD FR-SIM).
 */
export function SimulatorRangeBar({ p10Profit, p50Profit, p90Profit }: SimulatorRangeBarProps) {
  const span = p90Profit - p10Profit;
  const p50Percent =
    span <= 1e-6 ? 50 : Math.min(100, Math.max(0, ((p50Profit - p10Profit) / span) * 100));
  const zeroPercent =
    p10Profit < 0 && p90Profit > 0 && span > 1e-6
      ? Math.min(100, Math.max(0, (-p10Profit / span) * 100))
      : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <p className="type-label text-ink-muted">Profit range (P10 to P90)</p>
        <p className="text-xs text-ink-muted">Worst* → Best*</p>
      </div>

      <div
        className="relative h-5 w-full overflow-hidden rounded-full border border-card-border bg-linen"
        role="img"
        aria-label={`Profit range from ${formatInr(p10Profit)} worst P10 to ${formatInr(p90Profit)} best P90, with ${formatInr(p50Profit)} likely P50`}
      >
        {/* Left segment: Worst -> Likely (Taupe) */}
        <div
          className="absolute inset-y-0 left-0 bg-taupe/75"
          style={{ width: `${p50Percent}%` }}
        />
        {/* Right segment: Likely -> Best (Powder Blue) */}
        <div
          className="absolute inset-y-0 right-0 bg-powder"
          style={{ width: `${100 - p50Percent}%` }}
        />
        {/* Zero marker when range crosses breakeven */}
        {zeroPercent !== null && (
          <span
            aria-hidden="true"
            className="absolute inset-y-0 w-0.5 bg-danger"
            style={{ left: `${zeroPercent}%` }}
            title="₹0 break-even"
          />
        )}
        {/* Likely P50 marker */}
        <span
          aria-hidden="true"
          className="absolute top-1/2 h-6 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-surface bg-ink"
          style={{ left: `${p50Percent}%` }}
        />
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-md border border-card-border bg-linen/70 p-2">
          <span className="type-label text-ink-muted">Worst* P10</span>
          <p
            data-testid="sim-p10"
            className="type-numeric mt-0.5 text-xs whitespace-nowrap text-ink sm:text-sm"
          >
            {formatInr(p10Profit)}
          </p>
        </div>
        <div className="rounded-md border border-ink bg-ink p-2 text-linen">
          <span className="type-label text-linen/80">Likely P50</span>
          <p
            data-testid="sim-p50"
            className="type-numeric mt-0.5 text-xs whitespace-nowrap text-linen sm:text-sm"
          >
            {formatInr(p50Profit)}
          </p>
        </div>
        <div className="rounded-md border border-powder bg-powder/35 p-2">
          <span className="type-label text-ink">Best* P90</span>
          <p
            data-testid="sim-p90"
            className="type-numeric mt-0.5 text-xs whitespace-nowrap text-ink sm:text-sm"
          >
            {formatInr(p90Profit)}
          </p>
        </div>
      </div>

      <p className="text-xs leading-snug text-ink-muted">
        *Worst/Best = 10th/90th percentile, not absolute extremes.
      </p>
    </div>
  );
}
