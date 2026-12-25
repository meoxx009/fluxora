"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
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
  BreakEvenPoint,
  CostBreakdownPoint,
  RevenueVsExpensePoint,
  RunRatePoint,
  ScenarioComparisonPoint,
} from "@/lib/category-finance";
import { formatInr } from "@/lib/finance";

const SHORT_INR = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

function axisInr(val: number): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? "-" : "";
  if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(1)}L`;
  if (abs >= 1e3) return `${sign}₹${(abs / 1e3).toFixed(0)}K`;
  return `${sign}₹${SHORT_INR.format(abs)}`;
}

function tooltipValue(value: unknown): string {
  const num = typeof value === "number" ? value : Number(value);
  return Number.isFinite(num) ? formatInr(num) : "—";
}

function ChartEmpty({ label }: { label: string }) {
  return (
    <div className="flex h-52 items-center justify-center rounded-lg border border-dashed border-ice bg-linen/40 px-4 text-center text-xs text-ink-muted">
      {label}
    </div>
  );
}

function legendLabel(value: string) {
  return <span className="text-ink">{value}</span>;
}

export function RevenueVsExpensesChart({ data }: { data: RevenueVsExpensePoint[] }) {
  if (data.length === 0)
    return <ChartEmpty label="Enter inputs to compare revenue and expenses." />;
  return (
    <div role="img" className="h-56 w-full" aria-label="Revenue versus expenses chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: 4, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-ice)" />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }} />
          <YAxis tickFormatter={axisInr} tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }} />
          <Tooltip formatter={tooltipValue} />
          <Legend wrapperStyle={{ fontSize: 11 }} formatter={legendLabel} />
          <Bar dataKey="revenue" name="Revenue" fill="var(--color-powder)" radius={[4, 4, 0, 0]} />
          <Bar
            dataKey="variableExpenses"
            name="Variable costs"
            fill="var(--color-taupe)"
            radius={[4, 4, 0, 0]}
          />
          <Bar
            dataKey="fixedExpenses"
            name="Fixed + ads"
            fill="var(--color-ink)"
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CostBreakdownChart({ data }: { data: CostBreakdownPoint[] }) {
  const hasValues = data.some((d) => d.amount > 0);
  if (!hasValues)
    return <ChartEmpty label="Add operating or variable costs to see cost breakdown." />;
  const colors = ["var(--color-powder)", "var(--color-ink)", "var(--color-taupe)"];
  return (
    <div role="img" className="h-56 w-full" aria-label="Cost breakdown chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 8, right: 16, left: 12, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-ice)" />
          <XAxis
            type="number"
            tickFormatter={axisInr}
            tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={100}
            tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }}
          />
          <Tooltip formatter={tooltipValue} />
          <Bar dataKey="amount" name="Monthly cost" radius={[0, 4, 4, 0]}>
            {data.map((entry, idx) => (
              <Cell key={entry.name} fill={colors[idx % colors.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BreakEvenChart({
  data,
  breakEvenOrders,
}: {
  data: BreakEvenPoint[];
  breakEvenOrders: number | null;
}) {
  if (data.length === 0)
    return <ChartEmpty label="Enter unit economics to see break-even curve." />;
  return (
    <div role="img" className="h-56 w-full" aria-label="Break-even revenue and total cost chart">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 12, left: 4, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-ice)" />
          <XAxis dataKey="orders" tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }} />
          <YAxis tickFormatter={axisInr} tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }} />
          <Tooltip formatter={tooltipValue} labelFormatter={(v) => `${v} orders/mo`} />
          <Legend wrapperStyle={{ fontSize: 11 }} formatter={legendLabel} />
          {breakEvenOrders !== null && (
            <ReferenceLine
              x={breakEvenOrders}
              stroke="var(--color-taupe)"
              strokeDasharray="4 4"
              label={{ value: "BE", fontSize: 10, fill: "var(--color-ink)" }}
            />
          )}
          <Line
            type="monotone"
            dataKey="revenue"
            name="Net revenue"
            stroke="var(--color-powder)"
            strokeWidth={2.5}
            dot={{ r: 2.5 }}
          />
          <Line
            type="monotone"
            dataKey="totalCost"
            name="Total cost"
            stroke="var(--color-ink)"
            strokeWidth={2}
            dot={{ r: 2 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RunRateProjectionChart({ data }: { data: RunRatePoint[] }) {
  if (data.length === 0) return <ChartEmpty label="No projection available yet." />;
  return (
    <div role="img" className="h-56 w-full" aria-label="6-month constant run-rate projection chart">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: 4, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-ice)" />
          <XAxis dataKey="month" tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }} />
          <YAxis tickFormatter={axisInr} tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }} />
          <Tooltip formatter={tooltipValue} />
          <Legend wrapperStyle={{ fontSize: 11 }} formatter={legendLabel} />
          <ReferenceLine y={0} stroke="var(--color-ink-muted)" />
          <Area
            type="monotone"
            dataKey="cumulativeProfit"
            name="Cumulative profit"
            stroke="var(--color-ink)"
            fill="var(--color-powder)"
            fillOpacity={0.45}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ScenarioComparisonChart({ data }: { data: ScenarioComparisonPoint[] }) {
  if (data.length === 0)
    return <ChartEmpty label="Run the simulator to compare P10/P50/P90 scenarios." />;
  return (
    <div role="img" className="h-56 w-full" aria-label="Scenario comparison chart (P10, P50, P90)">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 14, right: 12, left: 4, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-ice)" />
          <XAxis
            dataKey="scenario"
            interval={0}
            tick={{ fontSize: 10, fill: "var(--color-ink-muted)" }}
          />
          <YAxis tickFormatter={axisInr} tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }} />
          <Tooltip formatter={tooltipValue} />
          <ReferenceLine y={0} stroke="var(--color-ink-muted)" />
          <Bar dataKey="profit" name="Monthly profit" radius={[4, 4, 0, 0]}>
            {data.map((entry) => (
              <Cell
                key={entry.scenario}
                fill={
                  entry.profit < 0
                    ? "var(--color-danger)"
                    : entry.scenario.includes("Best")
                      ? "var(--color-powder)"
                      : "var(--color-ink)"
                }
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
