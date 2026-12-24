"use client";

import { formatInr } from "@/lib/finance";
import { TORNADO_LABELS } from "@/lib/simulator-form";
import type { TornadoEntry } from "@/lib/simulator";

export interface SimulatorTornadoChartProps {
  tornado: TornadoEntry[];
}

/**
 * Pure horizontal sensitivity (tornado) chart.
 * Entries arrive pre-sorted descending by swing = |highProfit - lowProfit| (Decision 19).
 */
export function SimulatorTornadoChart({ tornado }: SimulatorTornadoChartProps) {
  const maxSwing = Math.max(1, ...tornado.map((entry) => entry.swing));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="type-label text-ink-muted">What moves profit most (tornado)</p>
        <p className="text-xs text-ink-muted">P10 → P90 swing</p>
      </div>

      <ul className="flex flex-col gap-3 rounded-lg border border-card-border bg-linen/60 p-3.5">
        {tornado.map((entry) => {
          const widthPct = entry.swing === 0 ? 0 : Math.max(4, (entry.swing / maxSwing) * 100);
          return (
            <li key={entry.input} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="type-small font-medium text-ink">
                  {TORNADO_LABELS[entry.input]}
                </span>
                <span className="type-numeric text-xs whitespace-nowrap text-ink">
                  Swing {formatInr(entry.swing)}
                </span>
              </div>
              <div
                className="h-3.5 w-full overflow-hidden rounded-full border border-card-border bg-surface"
                aria-hidden="true"
              >
                {widthPct > 0 && (
                  <div
                    className="h-full rounded-full bg-powder"
                    style={{ width: `${widthPct}%` }}
                  />
                )}
              </div>
              <div className="flex items-center justify-between text-[11px] text-ink-muted">
                <span>Input P10: {formatInr(entry.lowProfit)}</span>
                <span>Input P90: {formatInr(entry.highProfit)}</span>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="sr-only">
        <table>
          <caption>Tornado sensitivity summary</caption>
          <thead>
            <tr>
              <th scope="col">Input</th>
              <th scope="col">Profit at P10</th>
              <th scope="col">Profit at P90</th>
              <th scope="col">Swing</th>
            </tr>
          </thead>
          <tbody>
            {tornado.map((entry) => (
              <tr key={entry.input}>
                <td>{TORNADO_LABELS[entry.input]}</td>
                <td>{formatInr(entry.lowProfit)}</td>
                <td>{formatInr(entry.highProfit)}</td>
                <td>{formatInr(entry.swing)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
