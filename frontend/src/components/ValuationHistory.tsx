"use client";

/**
 * Valuation multiples over time — BUILD_PLAN.md Prompt 5, section 5;
 * extended with a computed historical series (real chart-depth pass,
 * same session as the balance sheet/cash flow additions).
 *
 * **Two separate charts, deliberately not one chart with two Y axes.**
 * P/E and P/B live on different scales, and a dual-axis chart would let
 * the two lines cross and diverge purely as an artefact of independently
 * chosen axis ranges — manufacturing a visual relationship that isn't in
 * the data. On a page whose entire purpose is helping people read
 * financial data correctly, that's not a stylistic preference.
 *
 * **Two series per chart, real ones solid, computed ones dashed.** The
 * real `history` series only accumulates a handful of points (IndianAPI
 * gives no historical P/E/P/B, only a daily "current" snapshot). The
 * `computed` series (backend's `build_computed_valuation_history`) is a
 * genuinely long real-price-driven approximation — real close price
 * divided by the most recently reported annual EPS/book value — shown
 * dashed and lower-opacity so it never reads as equivalent to the real
 * figure. Overlaying rather than replacing lets a reader see for
 * themselves how closely the two agree wherever both exist.
 *
 * Follows the standing chart rule (docs/DESIGN_SYSTEM.md): each series
 * states its current value in text (always from the real series, never
 * the computed one), and the full merged series is available as an
 * sr-only table. Colour is never the only carrier.
 *
 * Deliberately shows the series and stops. No "cheap"/"expensive"
 * framing, no fair-value band — those are judgements, and this is an
 * informational tool.
 */

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { memo, useMemo, useState } from "react";

import { formatDate, formatRatio } from "@/lib/format";
import type { ComputedValuationPoint, ValuationPoint } from "@/lib/types";
import { useThemeColors } from "@/lib/useThemeColors";

type MetricKey = "pe" | "ptb";
type ValuationHorizon = "1y" | "3y" | "5y" | "max";

type MergedPoint = {
  date: string;
  label: string;
  pe: number | null;
  ptb: number | null;
  computed_pe: number | null;
  computed_ptb: number | null;
};

const HORIZONS: { key: ValuationHorizon; label: string; days: number | null }[] = [
  { key: "1y", label: "1Y", days: 365 },
  { key: "3y", label: "3Y", days: 1095 },
  { key: "5y", label: "5Y", days: 1826 },
  { key: "max", label: "Max", days: null },
];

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

/** Union of both series' dates, real values winning where both exist
 * for the same date -- the merge exists to overlay, not to prefer one
 * source silently. */
function mergeValuationSeries(
  history: ValuationPoint[],
  computed: ComputedValuationPoint[],
): MergedPoint[] {
  const byDate = new Map<string, MergedPoint>();
  for (const point of computed) {
    byDate.set(point.date, {
      date: point.date,
      label: formatDate(point.date),
      pe: null,
      ptb: null,
      computed_pe: point.computed_pe,
      computed_ptb: point.computed_ptb,
    });
  }
  for (const point of history) {
    const existing = byDate.get(point.date);
    if (existing) {
      existing.pe = point.pe;
      existing.ptb = point.ptb;
    } else {
      byDate.set(point.date, {
        date: point.date,
        label: formatDate(point.date),
        pe: point.pe,
        ptb: point.ptb,
        computed_pe: null,
        computed_ptb: null,
      });
    }
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Adaptive decimation algorithm: downsamples large multi-year/max
 * datasets so Recharts renders lightweight SVG paths with instant response.
 */
function downsampleValuationPoints(points: MergedPoint[], targetCount = 280): MergedPoint[] {
  if (points.length <= targetCount) return points;
  const result: MergedPoint[] = [points[0]];
  const step = (points.length - 2) / (targetCount - 2);
  for (let i = 1; i < targetCount - 1; i++) {
    const idx = Math.round(i * step);
    if (points[idx]) result.push(points[idx]);
  }
  result.push(points[points.length - 1]);
  return result;
}

function latestValue(history: ValuationPoint[], key: MetricKey): number | null {
  // Walk backwards to the most recent *present* value — the newest row
  // having a null for one metric shouldn't blank out that metric's
  // current reading when an earlier real value exists. Always the real
  // series: the "current" figure never comes from the computed one.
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
  data: MergedPoint[];
  current: number | null;
  colors: Record<string, string>;
}) {
  const computedKey = `computed_${dataKey}` as const;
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
              minTickGap={28}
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
            <Legend
              wrapperStyle={{ fontSize: 11, color: colors["--color-text-secondary"] }}
            />
            <Line
              type="monotone"
              dataKey={computedKey}
              name="Computed, approximate"
              stroke={color}
              strokeWidth={1.5}
              strokeDasharray="4 3"
              strokeOpacity={0.55}
              dot={false}
              connectNulls={false}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey={dataKey}
              name="Reported"
              stroke={color}
              strokeWidth={2}
              dot={false}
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

function ValuationHistoryComponent({
  history,
  computed,
}: {
  history: ValuationPoint[];
  computed: ComputedValuationPoint[];
}) {
  const [horizon, setHorizon] = useState<ValuationHorizon>("max");
  const colors = useThemeColors(TOKENS);

  const fullChartData = useMemo(() => mergeValuationSeries(history, computed), [history, computed]);

  // Filter and downsample for the selected horizon
  const displayChartData = useMemo(() => {
    if (fullChartData.length === 0) return [];
    const selected = HORIZONS.find((h) => h.key === horizon);
    if (!selected || selected.days === null) {
      return downsampleValuationPoints(fullChartData);
    }
    const latestDate = fullChartData[fullChartData.length - 1].date;
    const cutoff = new Date(latestDate);
    cutoff.setDate(cutoff.getDate() - selected.days);
    const cutoffStr = cutoff.toISOString().slice(0, 10);
    const filtered = fullChartData.filter((p) => p.date >= cutoffStr);
    return downsampleValuationPoints(filtered);
  }, [fullChartData, horizon]);

  const hasComputed = computed.length > 0;
  const evEbitdaMissing = history.every((point) => point.ev_ebitda === null);

  return (
    <section className="flex flex-col gap-5 pt-10" aria-labelledby="valuation-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="valuation-heading"
          className="font-display text-section-heading text-text-primary"
        >
          Valuation history
        </h2>
        {fullChartData.length > 0 ? (
          <div role="tablist" aria-label="Valuation history period" className="flex gap-1">
            {HORIZONS.map((h) => {
              const selected = h.key === horizon;
              return (
                <button
                  key={h.key}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  onClick={() => setHorizon(h.key)}
                  className={[
                    "rounded px-2.5 py-1 text-label uppercase transition-colors press-scale",
                    selected
                      ? "bg-elevated text-text-primary font-medium shadow-sm"
                      : "text-text-secondary hover:text-text-primary hover:bg-elevated/50",
                  ].join(" ")}
                >
                  {h.label}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {history.length === 0 && computed.length === 0 ? (
        <p className="rounded-md border border-border bg-surface px-4 py-6 text-body text-text-secondary">
          No valuation history has been ingested for this company yet.
        </p>
      ) : (
        <>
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
                data={displayChartData}
                current={latestValue(history, m.key)}
                colors={colors}
              />
            ))}
          </div>

          {hasComputed ? (
            <p className="text-body text-text-secondary">
              The dashed line is computed from historical close price
              divided by the most recently reported annual EPS or book
              value — not IndianAPI&apos;s own figure, which only ever
              gives a single current reading with no history behind it.
              Real results are typically disclosed several weeks after
              the fiscal year ends, so a computed point right around a
              year transition can lag what the market actually knew
              that day. The solid line is the real reported figure.
            </p>
          ) : null}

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

export const ValuationHistory = memo(ValuationHistoryComponent);
