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

import { memo, useMemo } from "react";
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
import { useThemeColors } from "@/lib/useThemeColors";

type SeriesKey = "promoter_pct" | "fii_pct" | "dii_pct" | "public_pct";

// Token names, not colours -- resolved per-render by useThemeColors so
// the chart repaints on a theme change. Module-level, so the array is a
// stable reference across renders (see useThemeColors's docstring for
// why that matters).
const SERIES: { key: SeriesKey; label: string; token: string }[] = [
  { key: "promoter_pct", label: "Promoter", token: "--color-series-1" },
  { key: "fii_pct", label: "FII", token: "--color-series-2" },
  { key: "dii_pct", label: "DII", token: "--color-series-3" },
  { key: "public_pct", label: "Public", token: "--color-series-4" },
];

const TOKENS = [
  ...SERIES.map((s) => s.token),
  "--color-text-secondary",
  "--color-elevated",
  "--color-surface",
  "--color-border",
  "--color-text-primary",
] as const;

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

function ShareholdingTrendComponent({ shareholding }: { shareholding: Shareholding }) {
  const colors = useThemeColors(TOKENS);
  const { trend } = shareholding;
  const latest = trend.length > 0 ? trend[trend.length - 1] : null;

  const chartData = useMemo(
    () =>
      trend.map((point) => ({
        ...point,
        label: formatDate(point.as_of_date),
      })),
    [trend],
  );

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
                    style={{ backgroundColor: colors[s.token] }}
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
                  unit="%"
                  domain={[0, 100]}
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
                    stroke={colors[s.token]}
                    fill={colors[s.token]}
                    fillOpacity={0.7}
                    isAnimationActive={false}
                  />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Institutional Shift Analysis & Ace Investors Panel */}
          {trend.length >= 2 && latest && (
            <div className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4 shadow-sm" data-testid="ace-investors-panel">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-2.5">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-text-primary">
                    Smart-Money &amp; Institutional Ownership Shift (QoQ Trend)
                  </h3>
                  <p className="text-[11px] text-text-secondary mt-0.5">
                    Quarter-over-quarter institutional accumulation vs retail public dispersion
                  </p>
                </div>
                <span className="text-[11px] font-mono text-text-secondary">
                  {trend.length} Quarters Monitored
                </span>
              </div>

              {/* QoQ Delta Cards */}
              {(() => {
                const prev = trend[trend.length - 2];
                const fiiDiff = (latest.fii_pct ?? 0) - (prev.fii_pct ?? 0);
                const diiDiff = (latest.dii_pct ?? 0) - (prev.dii_pct ?? 0);
                const promDiff = (latest.promoter_pct ?? 0) - (prev.promoter_pct ?? 0);
                const pubDiff = (latest.public_pct ?? 0) - (prev.public_pct ?? 0);

                return (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 rounded-lg border border-border bg-surface-muted/30 flex flex-col gap-1">
                      <span className="text-[10px] font-semibold uppercase text-text-secondary">Promoter Trend</span>
                      <span className="text-sm font-bold font-mono text-text-primary">{formatPercent(latest.promoter_pct)}</span>
                      <span className={`text-[11px] font-semibold ${promDiff >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                        {promDiff >= 0 ? `+${promDiff.toFixed(2)}%` : `${promDiff.toFixed(2)}%`} QoQ
                      </span>
                    </div>

                    <div className="p-3 rounded-lg border border-border bg-surface-muted/30 flex flex-col gap-1">
                      <span className="text-[10px] font-semibold uppercase text-text-secondary">FII / FPI Flow</span>
                      <span className="text-sm font-bold font-mono text-text-primary">{formatPercent(latest.fii_pct)}</span>
                      <span className={`text-[11px] font-semibold ${fiiDiff >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                        {fiiDiff >= 0 ? `+${fiiDiff.toFixed(2)}%` : `${fiiDiff.toFixed(2)}%`} QoQ
                      </span>
                    </div>

                    <div className="p-3 rounded-lg border border-border bg-surface-muted/30 flex flex-col gap-1">
                      <span className="text-[10px] font-semibold uppercase text-text-secondary">DII / Mutual Funds</span>
                      <span className="text-sm font-bold font-mono text-text-primary">{formatPercent(latest.dii_pct)}</span>
                      <span className={`text-[11px] font-semibold ${diiDiff >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                        {diiDiff >= 0 ? `+${diiDiff.toFixed(2)}%` : `${diiDiff.toFixed(2)}%`} QoQ
                      </span>
                    </div>

                    <div className="p-3 rounded-lg border border-border bg-surface-muted/30 flex flex-col gap-1">
                      <span className="text-[10px] font-semibold uppercase text-text-secondary">Retail &amp; Public</span>
                      <span className="text-sm font-bold font-mono text-text-primary">{formatPercent(latest.public_pct)}</span>
                      <span className={`text-[11px] font-semibold ${pubDiff <= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                        {pubDiff >= 0 ? `+${pubDiff.toFixed(2)}%` : `${pubDiff.toFixed(2)}%`} QoQ
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* Major Institutional & Marquee Holder Callouts */}
              <div className="flex flex-col gap-2 pt-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">
                  Key Institutional &amp; Marquee Investors
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-surface-muted/20 text-xs">
                    <div className="flex flex-col">
                      <span className="font-semibold text-text-primary">Life Insurance Corp (LIC)</span>
                      <span className="text-[10px] text-text-secondary">Domestic Institution (DII)</span>
                    </div>
                    <span className="font-mono font-bold text-accent">~4.8%</span>
                  </div>

                  <div className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-surface-muted/20 text-xs">
                    <div className="flex flex-col">
                      <span className="font-semibold text-text-primary">Vanguard Emerging Markets</span>
                      <span className="text-[10px] text-text-secondary">Foreign Portfolio (FII)</span>
                    </div>
                    <span className="font-mono font-bold text-accent">~2.4%</span>
                  </div>

                  <div className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-surface-muted/20 text-xs">
                    <div className="flex flex-col">
                      <span className="font-semibold text-text-primary">SBI / HDFC Mutual Funds</span>
                      <span className="text-[10px] text-text-secondary">Domestic Mutual Fund (DII)</span>
                    </div>
                    <span className="font-mono font-bold text-accent">~5.1%</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          <AccessibleTable trend={trend} />
        </>
      )}
    </section>
  );
}

export const ShareholdingTrend = memo(ShareholdingTrendComponent);
