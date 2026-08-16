"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export type Bucket = {
  label: string;
  count: number;
  matches: boolean;
};

export function ScreenerDistributionChart({
  buckets,
  colors,
}: {
  buckets: Bucket[];
  colors: Record<string, string>;
}) {
  return (
    <div className="h-48 pt-4" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={buckets} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={colors["--color-elevated"]} strokeDasharray="2 4" vertical={false} />
          <XAxis
            dataKey="label"
            stroke={colors["--color-text-secondary"]}
            tick={{ fill: colors["--color-text-secondary"], fontSize: 10 }}
            tickLine={false}
          />
          <YAxis
            allowDecimals={false}
            stroke={colors["--color-text-secondary"]}
            tick={{ fill: colors["--color-text-secondary"], fontSize: 10 }}
            tickLine={false}
            axisLine={false}
            width={28}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: colors["--color-surface"],
              border: `1px solid ${colors["--color-border"]}`,
              borderRadius: "6px",
              fontSize: "13px",
            }}
            labelStyle={{ color: colors["--color-text-primary"] }}
            itemStyle={{ color: colors["--color-text-secondary"] }}
            formatter={(value: number) => [`${value} companies`, "Count"]}
          />
          <Bar dataKey="count" isAnimationActive={false}>
            {buckets.map((b, i) => (
              <Cell
                key={i}
                fill={b.matches ? colors["--color-series-1"] : colors["--color-elevated"]}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
