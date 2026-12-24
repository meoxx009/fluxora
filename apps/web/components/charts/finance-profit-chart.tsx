"use client";

import type { FinanceChartBar } from "@/lib/finance";
import { cn } from "@/lib/utils";

export interface FinanceProfitChartProps {
  bars: FinanceChartBar[];
}

const BAR_FILL_CLASS: Record<FinanceChartBar["tone"], string> = {
  positive: "fill-powder stroke-ink/25",
  cost: "fill-ink stroke-ink",
  loss: "fill-danger stroke-danger",
};

const SWATCH_CLASS: Record<FinanceChartBar["tone"], string> = {
  positive: "bg-powder border border-ink/25",
  cost: "bg-ink border border-ink",
  loss: "bg-danger border border-danger",
};

/**
 * Pure presentation chart for monthly unit contribution, fixed+ad costs, and profit/loss.
 * Zero financial arithmetic — receives precomputed bars from `buildFinanceChartBars()`.
 */
export function FinanceProfitChart({ bars }: FinanceProfitChartProps) {
  const maxAbs = Math.max(1, ...bars.map((bar) => Math.abs(bar.value)));
  const svgWidth = 420;
  const svgHeight = 200;
  const padLeft = 18;
  const padRight = 18;
  const padTop = 26;
  const padBottom = 34;
  const plotHeight = svgHeight - padTop - padBottom;
  const zeroY = padTop + plotHeight / 2;
  const halfHeight = plotHeight / 2 - 4;
  const colWidth = (svgWidth - padLeft - padRight) / Math.max(1, bars.length);
  const barWidth = Math.min(72, colWidth * 0.56);

  const summaryText = bars.map((bar) => `${bar.label}: ${bar.formattedValue}`).join(", ");

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="type-label text-ink-muted">Monthly breakdown</p>
        <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className={cn("size-2.5 rounded-xs", SWATCH_CLASS.positive)} aria-hidden="true" />
            Positive
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className={cn("size-2.5 rounded-xs", SWATCH_CLASS.cost)} aria-hidden="true" />
            Spend
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className={cn("size-2.5 rounded-xs", SWATCH_CLASS.loss)} aria-hidden="true" />
            Loss
          </span>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-card-border bg-linen/60 p-3">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="h-auto w-full min-w-[260px]"
          role="img"
          aria-label={`Monthly profit breakdown chart. ${summaryText}`}
        >
          {/* Zero baseline */}
          <line
            x1={padLeft}
            y1={zeroY}
            x2={svgWidth - padRight}
            y2={zeroY}
            stroke="currentColor"
            strokeWidth={1.25}
            className="text-ink-muted"
          />
          <text
            x={padLeft - 4}
            y={zeroY + 4}
            textAnchor="end"
            className="fill-ink-muted text-[10px] font-medium"
          >
            0
          </text>

          {bars.map((bar, idx) => {
            const centerX = padLeft + colWidth * idx + colWidth / 2;
            const rawHeight = (Math.abs(bar.value) / maxAbs) * halfHeight;
            const height = bar.value === 0 ? 2 : Math.max(4, rawHeight);
            const isNegative = bar.value < 0;
            const y = isNegative ? zeroY : zeroY - height;
            const valueY = isNegative ? Math.min(svgHeight - 20, y + height + 13) : y - 7;

            return (
              <g key={bar.key}>
                <rect
                  x={centerX - barWidth / 2}
                  y={y}
                  width={barWidth}
                  height={height}
                  rx={4}
                  strokeWidth={1}
                  className={cn(BAR_FILL_CLASS[bar.tone])}
                />
                <text
                  x={centerX}
                  y={valueY}
                  textAnchor="middle"
                  className="fill-ink font-mono-num text-[11px] font-semibold"
                >
                  {bar.formattedValue}
                </text>
                <text
                  x={centerX}
                  y={svgHeight - 10}
                  textAnchor="middle"
                  className="fill-ink-muted text-[10px] font-medium"
                >
                  {bar.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Text summary table alternative for screen readers & exact auditability */}
      <div className="sr-only">
        <table>
          <caption>Monthly finance breakdown values</caption>
          <thead>
            <tr>
              <th scope="col">Metric</th>
              <th scope="col">Amount</th>
            </tr>
          </thead>
          <tbody>
            {bars.map((bar) => (
              <tr key={bar.key}>
                <td>{bar.label}</td>
                <td>{bar.formattedValue}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
