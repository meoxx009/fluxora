"use client";

import { formatInr } from "@/lib/finance";
import type { HistogramBin } from "@/lib/simulator";

export interface SimulatorDistributionChartProps {
  histogram: HistogramBin[];
  p50Profit: number;
}

/**
 * Pure SVG profit distribution histogram rendered from precomputed bins in simulator.ts.
 */
export function SimulatorDistributionChart({
  histogram,
  p50Profit,
}: SimulatorDistributionChartProps) {
  const maxCount = Math.max(1, ...histogram.map((b) => b.count));
  const svgWidth = 440;
  const svgHeight = 180;
  const padX = 16;
  const padTop = 18;
  const padBottom = 32;
  const plotW = svgWidth - padX * 2;
  const plotH = svgHeight - padTop - padBottom;
  const binW = plotW / Math.max(1, histogram.length);

  const firstStart = histogram[0]?.start ?? p50Profit;
  const lastEnd = histogram[histogram.length - 1]?.end ?? p50Profit;
  const span = lastEnd - firstStart;
  const medianX = span <= 1e-6 ? svgWidth / 2 : padX + ((p50Profit - firstStart) / span) * plotW;

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="type-label text-ink-muted">Profit distribution</p>
        <div className="flex items-center gap-3 text-xs text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="size-2.5 rounded-xs border border-danger bg-danger/80"
              aria-hidden="true"
            />
            Loss
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="size-2.5 rounded-xs border border-ink/25 bg-powder"
              aria-hidden="true"
            />
            Profit
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-0.5 bg-ink" aria-hidden="true" />
            P50
          </span>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-card-border bg-linen/60 p-3">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="h-auto w-full min-w-[260px]"
          role="img"
          aria-label={`Profit distribution histogram from ${formatInr(firstStart)} to ${formatInr(lastEnd)}, median P50 ${formatInr(p50Profit)}`}
        >
          {/* Baseline */}
          <line
            x1={padX}
            y1={padTop + plotH}
            x2={svgWidth - padX}
            y2={padTop + plotH}
            stroke="currentColor"
            strokeWidth={1}
            className="text-ink-muted"
          />

          {histogram.map((bin, idx) => {
            const h = bin.count === 0 ? 0 : Math.max(3, (bin.count / maxCount) * plotH);
            const x = padX + idx * binW + 1.5;
            const w = Math.max(2, binW - 3);
            const y = padTop + plotH - h;
            return (
              <rect
                key={`${bin.start}-${idx}`}
                x={x}
                y={y}
                width={w}
                height={h}
                rx={2}
                className={
                  bin.isPositive ? "fill-powder stroke-ink/20" : "fill-danger/80 stroke-danger"
                }
                strokeWidth={0.75}
              >
                <title>{`${formatInr(bin.start)} to ${formatInr(bin.end)}: ${bin.count} runs`}</title>
              </rect>
            );
          })}

          {/* Median P50 dashed line */}
          <line
            x1={medianX}
            y1={padTop - 4}
            x2={medianX}
            y2={padTop + plotH}
            stroke="currentColor"
            strokeWidth={1.5}
            strokeDasharray="4 3"
            className="text-ink"
          />
          <text
            x={medianX}
            y={padTop - 6}
            textAnchor="middle"
            className="fill-ink font-mono-num text-[10px] font-semibold"
          >
            P50
          </text>

          {/* Min & max axis labels */}
          <text
            x={padX}
            y={svgHeight - 10}
            textAnchor="start"
            className="fill-ink-muted text-[10px]"
          >
            {formatInr(firstStart)}
          </text>
          <text
            x={svgWidth - padX}
            y={svgHeight - 10}
            textAnchor="end"
            className="fill-ink-muted text-[10px]"
          >
            {formatInr(lastEnd)}
          </text>
        </svg>
      </div>

      <div className="sr-only">
        <table>
          <caption>Profit distribution histogram bins</caption>
          <thead>
            <tr>
              <th scope="col">Profit range</th>
              <th scope="col">Runs</th>
            </tr>
          </thead>
          <tbody>
            {histogram.map((bin, idx) => (
              <tr key={`${bin.start}-${idx}`}>
                <td>
                  {formatInr(bin.start)} to {formatInr(bin.end)}
                </td>
                <td>{bin.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
