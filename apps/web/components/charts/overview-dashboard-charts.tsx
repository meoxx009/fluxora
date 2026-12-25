"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type {
  BudgetAllocationPoint,
  SavedMonthlySnapshot,
  StartupCostItem,
  ValidationProgressPoint,
} from "@/lib/business-dashboard";
import { formatInr } from "@/lib/finance";

export {
  BreakEvenChart,
  CostBreakdownChart,
  RevenueVsExpensesChart,
  ScenarioComparisonChart,
} from "./multi-business-charts";

const SHORT_INR = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

function axisInr(val: number): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? "-" : "";
  if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(1)}L`;
  if (abs >= 1e3) return `${sign}₹${(abs / 1e3).toFixed(0)}K`;
  return `${sign}₹${SHORT_INR.format(abs)}`;
}

function tooltipInr(value: unknown): string {
  const num = typeof value === "number" ? value : Number(value);
  return Number.isFinite(num) ? formatInr(num) : "—";
}

function ChartEmpty({ label, heightClass = "h-52" }: { label: string; heightClass?: string }) {
  return (
    <div
      className={`flex ${heightClass} items-center justify-center rounded-lg border border-dashed border-ice bg-linen/40 px-4 text-center text-xs text-ink-muted`}
    >
      {label}
    </div>
  );
}

function legendText(value: string) {
  return <span className="text-ink">{value}</span>;
}

export function BudgetAllocationChart({ data }: { data: BudgetAllocationPoint[] }) {
  if (!data.some((d) => d.amount > 0)) {
    return <ChartEmpty label="Add a budget or startup cost estimate to view allocation." />;
  }
  const fills = ["var(--color-ink)", "var(--color-powder)"];
  return (
    <div role="img" className="h-52 w-full" aria-label="Budget allocation chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 14, right: 12, left: 4, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-ice)" />
          <XAxis
            dataKey="name"
            interval={0}
            tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }}
          />
          <YAxis tickFormatter={axisInr} tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }} />
          <Tooltip formatter={tooltipInr} />
          <Bar dataKey="amount" name="Amount" radius={[6, 6, 0, 0]}>
            {data.map((entry, idx) => (
              <Cell key={entry.name} fill={fills[idx % fills.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StartupCostBreakdownChart({ data }: { data: StartupCostItem[] }) {
  if (!data.some((d) => d.amount > 0)) {
    return (
      <ChartEmpty label="Add startup cost line items in Finance Planner." heightClass="h-56" />
    );
  }
  const fills = [
    "var(--color-ink)",
    "var(--color-powder)",
    "var(--color-taupe)",
    "var(--color-ice)",
    "var(--color-ink-muted)",
  ];
  return (
    <div role="img" className="h-56 w-full" aria-label="Estimated startup cost breakdown chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-ice)" />
          <XAxis
            type="number"
            tickFormatter={axisInr}
            tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={118}
            tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }}
          />
          <Tooltip formatter={tooltipInr} />
          <Bar dataKey="amount" name="Cost" radius={[0, 4, 4, 0]}>
            {data.map((entry, idx) => (
              <Cell key={entry.name} fill={fills[idx % fills.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ValidationProgressChart({ data }: { data: ValidationProgressPoint[] }) {
  if (data.length === 0) {
    return <ChartEmpty label="No module validation data available yet." />;
  }
  const fillMap: Record<ValidationProgressPoint["status"], string> = {
    completed: "var(--color-powder)",
    in_progress: "var(--color-ink)",
    needs_attention: "var(--color-taupe)",
    not_started: "var(--color-ice)",
  };
  return (
    <div role="img" className="h-52 w-full" aria-label="Module validation progress chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 14, right: 12, left: 0, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-ice)" />
          <XAxis
            dataKey="name"
            interval={0}
            tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }}
          />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }} />
          <Tooltip />
          <Bar dataKey="count" name="Modules" radius={[6, 6, 0, 0]}>
            {data.map((entry) => (
              <Cell key={entry.name} fill={fillMap[entry.status]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function HistoricalTrendChart({ data }: { data: SavedMonthlySnapshot[] }) {
  if (data.length < 2) {
    return (
      <div className="flex h-56 flex-col items-start justify-center gap-1.5 rounded-lg border border-dashed border-ice bg-linen/45 px-5 text-left">
        <p className="font-display text-sm font-semibold text-ink">No historical data yet</p>
        <p className="text-xs leading-relaxed text-ink-muted">
          Trends require at least 2 saved monthly snapshots. FLUXORA never invents past performance
          or fills missing months with 0.
        </p>
        <p className="text-xs leading-relaxed text-ink-muted">
          Save monthly revenue and expense snapshots over time to unlock this chart.
        </p>
      </div>
    );
  }
  return (
    <div
      role="img"
      className="h-56 w-full"
      aria-label="Historical revenue, expense, and profit trends"
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 12, left: 4, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-ice)" />
          <XAxis dataKey="period" tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }} />
          <YAxis tickFormatter={axisInr} tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }} />
          <Tooltip formatter={tooltipInr} />
          <Legend wrapperStyle={{ fontSize: 11 }} formatter={legendText} />
          <ReferenceLine y={0} stroke="var(--color-ink-muted)" />
          <Line
            type="monotone"
            dataKey="revenue"
            name="Revenue"
            stroke="var(--color-powder)"
            strokeWidth={2.5}
            dot={{ r: 3 }}
          />
          <Line
            type="monotone"
            dataKey="expenses"
            name="Expenses"
            stroke="var(--color-ink)"
            strokeWidth={2}
            dot={{ r: 2.5 }}
          />
          <Line
            type="monotone"
            dataKey="profit"
            name="Net profit"
            stroke="var(--color-taupe)"
            strokeWidth={2}
            dot={{ r: 2.5 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
