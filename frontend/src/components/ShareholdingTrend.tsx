"use client";

/**
 * Shareholding composition over time — BUILD_PLAN.md Prompt 5, section 4.
 *
 * A stacked area chart, because shareholding is genuinely a
 * parts-of-a-whole quantity and the question people actually ask of it
 * ("is the promoter selling down? are institutions accumulating?") is
 * about composition shifting over time, not four unrelated lines.
 *
 * Charting uses Recharts, which is a fixed stack decision in CLAUDE.md,
 * not re-litigated here. It is styled from the design tokens rather than
 * left on default library theming (BUILD_PLAN Prompt 8).
 *
 * **Colour is never the only carrier of meaning.** The series ramp is
 * ordered by descending luminance so stack layers stay distinguishable
 * with no colour perception at all (see tailwind.config.cjs), the legend
 * states each series' current value numerically, and a visually-hidden
 * table carries the full series for screen readers. A chart that only
 * works if you can see colour is not accessible, and a stacked chart is
 * the worst offender.
 */

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { formatDate, formatPercent } from "@/lib/format";
import type { Shareholding, ShareholdingPoint } from "@/lib/types";

type SeriesKey = "promoter_pct" | "fii_pct" | "dii_pct" | "public_pct";

const SERIES: { key: SeriesKey; label: string; color: string }[] = [
  { key: "promoter_pct", label: "Promoter", color: "#FCD34D" },
  { key: "fii_pct", label: "FII", color: "#2DD4BF" },
  { key: "dii_pct", label: "DII", color: "#5B8DEF" },
  { key: "public_pct", label: "Public", color: "#8B5CF6" },
];

const AXIS_COLOR = "#9BA1AE";
const GRID_COLOR = "#2D3644";

function PledgeNotice({ threshold, pledgePct }: { threshold: number; pledgePct: number | null }) {
  return (
    // `warning` (amber), never `loss` (red) -- red and green are
    // reserved exclusively for gain/loss data, so a risk flag borrowing
    // red would start eroding that meaning.
    <div className="flex gap-3 rounded-md border-l-4 border-warning bg-surface px-4 py-3">
      <span aria-hidden="true" className="text-warning">
        !
      </span>
      <p className="text-body text-text-secondary">
        <span className="text-text-primary">
          Promoter pledging is {formatPercent(pledgePct)}
        </span>
        , above the {formatPercent(threshold)} level this tool flags for
        attention. Pledged promoter shares can be sold by lenders if their
        value falls. This is a factual disclosure, not an assessment of the
        company.
      </p>
    </div>
  );
}

function EmptyState() {
  return (
    <p className="rounded-md border border-border bg-surface px-4 py-6 text-body text-text-secondary">
      No shareholding pattern data has been ingested for this company yet.
    </p>
  );
}

/**
 * Full series as a real table, visually hidden. This is the text
 * alternative for the chart (WCAG 1.1.1) — not decoration, and the
 * reason the chart itself can stay uncluttered.
 */
function AccessibleTable({ trend }: { trend: ShareholdingPoint[] }) {
  return (
    <table className="sr-only">
      <caption>Shareholding pattern by reporting date</caption>
      <thead>
        <tr>
          <th scope="col">Date</th>
          {SERIES.map((s) => (
            <th key={s.key} scope="col">
              {s.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {trend.map((point) => (
          <tr key={point.as_of_date}>
            <th scope="row">{formatDate(point.as_of_date)}</th>
            {SERIES.map((s) => (
              <td key={s.key}>{formatPercent(point[s.key])}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function ShareholdingTrend({ shareholding }: { shareholding: Shareholding }) {
  const { trend } = shareholding;
  const latest = trend.length > 0 ? trend[trend.length - 1] : null;

  const chartData = trend.map((point) => ({
    ...point,
    label: formatDate(point.as_of_date),
  }));

  return (
    <section
      className="flex flex-col gap-5 pt-10"
      aria-labelledby="shareholding-heading"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2
          id="shareholding-heading"
          className="font-display text-section-heading text-text-primary"
        >
          Shareholding
        </h2>
        {latest ? (
          <span className="text-label uppercase text-text-secondary">
            as of {formatDate(latest.as_of_date)}
          </span>
        ) : null}
      </div>

      {shareholding.promoter_pledge_flagged && latest ? (
        <PledgeNotice
          threshold={shareholding.promoter_pledge_flag_threshold_pct}
          pledgePct={latest.promoter_pledge_pct}
        />
      ) : null}

      {trend.length === 0 ? (
        <EmptyState />
      ) : (
        <>
          {/* Legend carries the current value for each series, so the
              chart is readable without distinguishing four colours.
              The labelled group wrapper is real semantics, not test
              scaffolding: it names this cluster of values for screen
              readers, and distinguishes it from the identical series
              labels in the text-alternative table below. */}
          <div role="group" aria-label="Current shareholding composition">
            <dl className="flex flex-wrap gap-x-6 gap-y-2">
              {SERIES.map((s) => (
                <div key={s.key} className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 shrink-0 rounded-sm"
                    style={{ backgroundColor: s.color }}
                  />
                  <dt className="text-label uppercase text-text-secondary">
                    {s.label}
                  </dt>
                  <dd className="text-body tabular-nums text-text-primary">
                    {latest ? formatPercent(latest[s.key]) : "—"}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="h-72 w-full" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid stroke={GRID_COLOR} strokeDasharray="2 4" vertical={false} />
                <XAxis
                  dataKey="label"
                  stroke={AXIS_COLOR}
                  tick={{ fill: AXIS_COLOR, fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: GRID_COLOR }}
                />
                <YAxis
                  unit="%"
                  domain={[0, 100]}
                  stroke={AXIS_COLOR}
                  tick={{ fill: AXIS_COLOR, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={44}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#1B212C",
                    border: "1px solid #566173",
                    borderRadius: "6px",
                    fontSize: "13px",
                  }}
                  labelStyle={{ color: "#F0F1F3" }}
                  itemStyle={{ color: "#9BA1AE" }}
                  formatter={(value: number | string) =>
                    formatPercent(typeof value === "number" ? value : null)
                  }
                />
                {SERIES.map((s) => (
                  <Area
                    key={s.key}
                    type="monotone"
                    dataKey={s.key}
                    name={s.label}
                    stackId="shareholding"
                    stroke={s.color}
                    fill={s.color}
                    fillOpacity={0.7}
                    isAnimationActive={false}
                  />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <AccessibleTable trend={trend} />
        </>
      )}
    </section>
  );
}
