"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatIndianCurrencyScaled } from "@/lib/format";
import type { GrowthPoint } from "@/lib/sipCalculator";

export function SipGrowthChart({
  series,
  colors,
}: {
  series: GrowthPoint[];
  colors: Record<string, string>;
}) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={series} margin={{ top: 8, right: 8, left: 8, bottom: 8 }}>
          <CartesianGrid stroke={colors["--color-border"]} strokeDasharray="3 3" />
          <XAxis
            dataKey="year"
            tickFormatter={(y) => `Yr ${y}`}
            stroke={colors["--color-text-secondary"]}
            tick={{ fill: colors["--color-text-secondary"], fontSize: 12 }}
          />
          <YAxis
            tickFormatter={(v) => formatIndianCurrencyScaled(v)}
            stroke={colors["--color-text-secondary"]}
            tick={{ fill: colors["--color-text-secondary"], fontSize: 12 }}
            width={90}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: colors["--color-elevated"],
              border: `1px solid ${colors["--color-border"]}`,
              color: colors["--color-text-primary"],
            }}
            formatter={(value: number) => formatIndianCurrencyScaled(value)}
            labelFormatter={(y) => `Year ${y}`}
          />
          <Line
            type="monotone"
            dataKey="invested"
            name="Amount invested"
            stroke={colors["--color-series-3"]}
            strokeWidth={2}
            dot={false}
          />
          <Line
            type="monotone"
            dataKey="projectedValue"
            name="Projected value"
            stroke={colors["--color-series-1"]}
            strokeWidth={2}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
