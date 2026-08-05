"use client";

/**
 * Valuation multiples over time — BUILD_PLAN.md Prompt 5, section 5.
 *
 * **Two separate charts, deliberately not one chart with two Y axes.**
 * P/E and P/B live on different scales, and a dual-axis chart would let
 * the two lines cross and diverge purely as an artefact of independently
 * chosen axis ranges — manufacturing a visual relationship that isn't in
 * the data. On a page whose entire purpose is helping people read
 * financial data correctly, that's not a stylistic preference.
 *
 * Follows the standing chart rule (docs/DESIGN_SYSTEM.md): each series
 * states its current value in text, and the full series is available as
 * an sr-only table. Colour is never the only carrier.
 *
 * Deliberately shows the series and stops. No "cheap"/"expensive"
 * framing, no fair-value band — those are judgements, and this is an
 * informational tool.
 */

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { formatDate, formatRatio } from "@/lib/format";
import type { ValuationPoint } from "@/lib/types";
import { useThemeColors } from "@/lib/useThemeColors";

type MetricKey = "pe" | "ptb";

// Token names, resolved per-render by useThemeColors -- see
// ShareholdingTrend for the same pattern and why Recharts needs it
// rather than a plain `var(--color-x)` string.
const METRICS: { key: MetricKey; label: string; token: string }[] = [
  { key: "pe", label: "P/E", token: "--color-series-1" },
  { key: "ptb", label: "P/B", token: "--color-series-3" },
];

const TOKENS = [
  ...METRICS.map((m) => m.token),
  "--color-text-secondary",
  "--color-elevated",
  "--color-surface",
  "--color-border",
  "--color-text-primary",
] as const;

function latestValue(history: ValuationPoint[], key: MetricKey): number | null {
  // Walk backwards to the most recent *present* value — the newest row
  // having a null for one metric shouldn't blank out that metric's
  // current reading when an earlier real value exists.
  for (let i = history.length - 1; i >= 0; i -= 1) {
    const value = history[i][key];
    if (value !== null) return value;
  }
  return null;
}

function MetricChart({
  label,
  color,
  dataKey,
  data,
  current,
  colors,
}: {
  label: string;
  color: string;
  dataKey: MetricKey;
  data: (ValuationPoint & { label: string })[];
  current: number | null;
  colors: Record<string, string>;
}) {
  return (
    <div className="flex flex-1 flex-col gap-3">
      <div className="flex items-baseline gap-3">
        <span className="text-label uppercase text-text-secondary">{label}</span>
        <span className="text-card-heading tabular-nums text-text-primary">
          {formatRatio(current)}
        </span>
        <span className="text-label text-text-secondary">current</span>
      </div>
      <div className="h-56 w-full" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid
              stroke={colors["--color-elevated"]}
              strokeDasharray="2 4"
              vertical={false}
            />
            <XAxis
              dataKey="label"
              stroke={colors["--color-text-secondary"]}
              tick={{ fill: colors["--color-text-secondary"], fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: colors["--color-elevated"] }}
              minTickGap={24}
            />
            <YAxis
              stroke={colors["--color-text-secondary"]}
              tick={{ fill: colors["--color-text-secondary"], fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              width={44}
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
              formatter={(value: number | string) =>
                formatRatio(typeof value === "number" ? value : null)
              }
            />
            <Line
              type="monotone"
              dataKey={dataKey}
              name={label}
              stroke={color}
              strokeWidth={2}
              dot={false}
              // Gaps stay gaps: a missing reading is not interpolated
              // into a line that implies data we don't have.
              connectNulls={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function AccessibleTable({ history }: { history: ValuationPoint[] }) {
  return (
    <table className="sr-only">
      <caption>Valuation multiples by date</caption>
      <thead>
        <tr>
          <th scope="col">Date</th>
          {METRICS.map((m) => (
            <th key={m.key} scope="col">
              {m.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {history.map((point) => (
          <tr key={point.date}>
            <th scope="row">{formatDate(point.date)}</th>
            {METRICS.map((m) => (
              <td key={m.key}>{formatRatio(point[m.key])}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function ValuationHistory({ history }: { history: ValuationPoint[] }) {
  const colors = useThemeColors(TOKENS);
  const chartData = history.map((point) => ({
    ...point,
    label: formatDate(point.date),
  }));

  // Data-driven rather than hardcoded: if a verified EV/EBITDA source is
  // ever added upstream, this note disappears on its own instead of
  // becoming a stale lie.
  const evEbitdaMissing = history.every((point) => point.ev_ebitda === null);

  return (
    <section className="flex flex-col gap-5 pt-10" aria-labelledby="valuation-heading">
      <h2
        id="valuation-heading"
        className="font-display text-section-heading text-text-primary"
      >
        Valuation history
      </h2>

      {history.length === 0 ? (
        <p className="rounded-md border border-border bg-surface px-4 py-6 text-body text-text-secondary">
          No valuation history has been ingested for this company yet.
        </p>
      ) : (
        <>
          {/* Labelled group, same pattern as ShareholdingTrend's legend:
              every section carrying an sr-only text alternative
              necessarily duplicates its labels and values, so the
              on-screen readings need their own named region to be
              distinguishable — for screen readers first, and for tests
              as a consequence. */}
          <div
            role="group"
            aria-label="Current valuation multiples"
            className="flex flex-col gap-8 lg:flex-row lg:gap-10"
          >
            {METRICS.map((m) => (
              <MetricChart
                key={m.key}
                label={m.label}
                color={colors[m.token]}
                dataKey={m.key}
                data={chartData}
                current={latestValue(history, m.key)}
                colors={colors}
              />
            ))}
          </div>

          {/* Said out loud rather than quietly omitted: people coming
              from other screeners expect EV/EBITDA, and an absent row
              looks like an oversight unless the absence is explained. */}
          {evEbitdaMissing ? (
            <p className="text-body text-text-secondary">
              EV/EBITDA is not shown — there is no verified source for it in
              our data feed, and estimating it would misrepresent an estimate
              as a reported figure.
            </p>
          ) : null}

          <AccessibleTable history={history} />
        </>
      )}
    </section>
  );
}
