"use client";

/**
 * Valuation multiples over time — BUILD_PLAN.md Prompt 5, section 5;
 * extended with a computed historical series (real chart-depth pass,
 * same session as the balance sheet/cash flow additions).
 *
 * Charting uses pure SVG (previously Recharts, migrated to reduce
 * bundle size).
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

import { memo, useCallback, useRef, useState, useMemo } from "react";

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

const METRIC_PAD = { top: 4, right: 8, bottom: 24, left: 44 };
const METRIC_W = 600;
const METRIC_H = 224;
const METRIC_CW = METRIC_W - METRIC_PAD.left - METRIC_PAD.right;
const METRIC_CH = METRIC_H - METRIC_PAD.top - METRIC_PAD.bottom;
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
 * datasets so the SVG chart renders lightweight paths with instant response.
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

function buildLinePath(
  data: MergedPoint[],
  key: string,
  xOf: (i: number) => number,
  yOf: (v: number) => number,
): string {
  const segments: string[] = [];
  let drawing = false;
  for (let i = 0; i < data.length; i++) {
    const v = (data[i] as Record<string, unknown>)[key] as number | null;
    if (v === null || v === undefined) {
      drawing = false;
      continue;
    }
    segments.push(`${drawing ? "L" : "M"}${xOf(i).toFixed(1)},${yOf(v).toFixed(1)}`);
    drawing = true;
  }
  return segments.join(" ");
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
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const computedKey = `computed_${dataKey}` as const;

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!containerRef.current || data.length < 2) return;
      const rect = containerRef.current.getBoundingClientRect();
      const mouseX = ((e.clientX - rect.left) / rect.width) * METRIC_W;
      const relX = (mouseX - METRIC_PAD.left) / METRIC_CW;
      const idx = Math.round(relX * (data.length - 1));
      setHoveredIdx(Math.max(0, Math.min(data.length - 1, idx)));
    },
    [data.length],
  );

  const allValues = data.flatMap((p) =>
    [p[dataKey], p[computedKey]].filter((v): v is number => v !== null && v !== undefined),
  );
  const minVal = allValues.length > 0 ? Math.min(...allValues) : 0;
  const maxVal = allValues.length > 0 ? Math.max(...allValues) : 1;
  const range = maxVal - minVal || 1;
  const padded = { min: minVal - range * 0.05, max: maxVal + range * 0.05 };
  const pRange = padded.max - padded.min;

  const yOf = (v: number) =>
    METRIC_PAD.top + METRIC_CH - ((v - padded.min) / pRange) * METRIC_CH;

  const xOf = (i: number) =>
    METRIC_PAD.left +
    (data.length > 1 ? (i / (data.length - 1)) * METRIC_CW : METRIC_CW / 2);

  const reportedPath = buildLinePath(data, dataKey, xOf, yOf);
  const computedPath = buildLinePath(data, computedKey, xOf, yOf);

  const tickCount = 5;
  const yTicks: number[] = [];
  for (let i = 0; i <= tickCount; i++) {
    yTicks.push(padded.min + (pRange / tickCount) * i);
  }

  const xLabelStep = Math.max(1, Math.ceil(data.length / 8));

  return (
    <div className="flex flex-1 flex-col gap-3">
      <div className="flex items-baseline gap-3">
        <span className="text-label uppercase text-text-secondary">{label}</span>
        <span className="text-card-heading tabular-nums text-text-primary">
          {formatRatio(current)}
        </span>
        <span className="text-label text-text-secondary">current</span>
      </div>
      <div
        ref={containerRef}
        className="relative h-56 w-full"
        aria-hidden="true"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoveredIdx(null)}
      >
        <svg
          viewBox={`0 0 ${METRIC_W} ${METRIC_H}`}
          className="h-full w-full"
          preserveAspectRatio="xMidYMid meet"
        >
          {yTicks.map((t) => (
            <g key={t}>
              <line
                x1={METRIC_PAD.left}
                y1={yOf(t)}
                x2={METRIC_W - METRIC_PAD.right}
                y2={yOf(t)}
                style={{ stroke: colors["--color-elevated"] }}
                strokeDasharray="2 4"
              />
              <text
                x={METRIC_PAD.left - 4}
                y={yOf(t)}
                textAnchor="end"
                dominantBaseline="middle"
                style={{ fill: colors["--color-text-secondary"], fontSize: 11 }}
              >
                {t.toFixed(1)}
              </text>
            </g>
          ))}

          <line
            x1={METRIC_PAD.left}
            y1={METRIC_PAD.top + METRIC_CH}
            x2={METRIC_W - METRIC_PAD.right}
            y2={METRIC_PAD.top + METRIC_CH}
            style={{ stroke: colors["--color-elevated"] }}
          />

          {data.map((p, i) =>
            i % xLabelStep === 0 ? (
              <text
                key={i}
                x={xOf(i)}
                y={METRIC_H - 4}
                textAnchor="middle"
                style={{ fill: colors["--color-text-secondary"], fontSize: 11 }}
              >
                {p.label}
              </text>
            ) : null,
          )}

          {computedPath && (
            <path
              d={computedPath}
              fill="none"
              style={{ stroke: color }}
              strokeWidth={1.5}
              strokeDasharray="4 3"
              strokeOpacity={0.55}
            />
          )}

          {reportedPath && (
            <path
              d={reportedPath}
              fill="none"
              style={{ stroke: color }}
              strokeWidth={2}
            />
          )}

          {hoveredIdx !== null && (
            <line
              x1={xOf(hoveredIdx)}
              y1={METRIC_PAD.top}
              x2={xOf(hoveredIdx)}
              y2={METRIC_PAD.top + METRIC_CH}
              style={{ stroke: colors["--color-text-primary"] }}
              strokeDasharray="2 2"
              strokeOpacity={0.4}
            />
          )}
        </svg>

        {hoveredIdx !== null && (
          <div
            className="pointer-events-none absolute z-10 rounded-md px-3 py-2 text-xs shadow-md"
            style={{
              backgroundColor: colors["--color-surface"],
              border: `1px solid ${colors["--color-border"]}`,
              left: `${(xOf(hoveredIdx) / METRIC_W) * 100}%`,
              top: 0,
              transform: "translateX(-50%)",
            }}
          >
            <div className="mb-1 font-medium" style={{ color: colors["--color-text-primary"] }}>
              {data[hoveredIdx].label}
            </div>
            <div style={{ color: colors["--color-text-secondary"] }}>
              Reported: {formatRatio(data[hoveredIdx][dataKey])}
            </div>
            <div style={{ color: colors["--color-text-secondary"] }}>
              Computed: {formatRatio(data[hoveredIdx][computedKey])}
            </div>
          </div>
        )}
      </div>

      <div className="flex gap-4 text-[11px]" style={{ color: colors["--color-text-secondary"] }}>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-4" style={{ backgroundColor: color }} />
          Reported
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="inline-block h-0.5 w-4"
            style={{
              backgroundColor: color,
              opacity: 0.55,
              backgroundImage: `repeating-linear-gradient(90deg, ${color} 0 4px, transparent 4px 7px)`,
              background: `repeating-linear-gradient(90deg, ${color} 0 4px, transparent 4px 7px)`,
            }}
          />
          Computed, approximate
        </span>
      </div>
    </div>
  );
}

function AccessibleTable({ history }: { history: ValuationPoint[] }) {
  // The sr-only class must live on a wrapping block element, NOT on the
  // <table> itself: `height:1px`/`width:1px` are treated as *minimums* on
  // display:table, so a many-row table stays full-height (only visually
  // clipped) and, being position:absolute, extends the document's scroll
  // height -- a "dead scroll" past the footer. A block <div> honours the
  // 1px height + overflow:hidden and clips the table inside it.
  return (
    <div className="sr-only">
      <table>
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
    </div>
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
    <section className="flex flex-col gap-4 pt-0 min-h-[320px]" aria-labelledby="valuation-heading">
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
