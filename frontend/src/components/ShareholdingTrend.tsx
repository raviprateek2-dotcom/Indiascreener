"use client";

/**
 * Shareholding composition over time — BUILD_PLAN.md Prompt 5, section 4.
 *
 * A stacked area chart and multi-quarter institutional flow matrix.
 * Tracks Promoter, FII, DII, and Public ownership shifts, promoter pledging
 * encumbrance risk tiers, and 1-year smart-money accumulation trends.
 */

import { memo, useCallback, useRef, useState, useMemo } from "react";

import { formatDate, formatPercent, EM_DASH } from "@/lib/format";
import type { Shareholding, ShareholdingPoint } from "@/lib/types";
import { useThemeColors } from "@/lib/useThemeColors";

type SeriesKey = "promoter_pct" | "fii_pct" | "dii_pct" | "public_pct";

const CHART_PAD = { top: 8, right: 8, bottom: 24, left: 44 };
const CHART_W = 700;
const CHART_H = 288;
const CHART_CW = CHART_W - CHART_PAD.left - CHART_PAD.right;
const CHART_CH = CHART_H - CHART_PAD.top - CHART_PAD.bottom;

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
    <div className="flex gap-3 rounded-md border-l-4 border-warning bg-surface px-4 py-3">
      <span aria-hidden="true" className="text-warning font-bold">
        !
      </span>
      <p className="text-body text-text-secondary">
        <span className="text-text-primary font-semibold">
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
 * alternative for the chart (WCAG 1.1.1).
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
          <th scope="col">Pledge %</th>
        </tr>
      </thead>
      <tbody>
        {trend.map((point) => (
          <tr key={point.as_of_date}>
            <th scope="row">{formatDate(point.as_of_date)}</th>
            {SERIES.map((s) => (
              <td key={s.key}>{formatPercent(point[s.key])}</td>
            ))}
            <td>{formatPercent(point.promoter_pledge_pct)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

type ChartDatum = ShareholdingPoint & { label: string };

function ShareholdingAreaChart({
  chartData,
  colors,
}: {
  chartData: ChartDatum[];
  colors: Record<string, string>;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!containerRef.current || chartData.length < 2) return;
      const rect = containerRef.current.getBoundingClientRect();
      const mouseX = ((e.clientX - rect.left) / rect.width) * CHART_W;
      const relX = (mouseX - CHART_PAD.left) / CHART_CW;
      const idx = Math.round(relX * (chartData.length - 1));
      setHoveredIdx(Math.max(0, Math.min(chartData.length - 1, idx)));
    },
    [chartData.length],
  );

  if (chartData.length === 0) return null;

  const xOf = (i: number) =>
    CHART_PAD.left +
    (chartData.length > 1 ? (i / (chartData.length - 1)) * CHART_CW : CHART_CW / 2);
  const yOf = (v: number) => CHART_PAD.top + CHART_CH - (v / 100) * CHART_CH;

  const cumulative = chartData.map((point) => {
    let sum = 0;
    const sums: number[] = [];
    for (const s of SERIES) {
      sums.push(sum);
      sum += (point[s.key] as number) ?? 0;
    }
    sums.push(sum);
    return sums;
  });

  const areaPaths = SERIES.map((_, si) => {
    const top = chartData.map(
      (_, j) => `${j === 0 ? "M" : "L"}${xOf(j).toFixed(1)},${yOf(cumulative[j][si + 1]).toFixed(1)}`,
    );
    const bottom = chartData.map((_, j) => {
      const rj = chartData.length - 1 - j;
      return `L${xOf(rj).toFixed(1)},${yOf(cumulative[rj][si]).toFixed(1)}`;
    });
    return [...top, ...bottom, "Z"].join(" ");
  });

  const yTicks = [0, 20, 40, 60, 80, 100];
  const xLabelStep = Math.max(1, Math.ceil(chartData.length / 8));

  return (
    <div
      ref={containerRef}
      className="relative h-72 w-full"
      aria-hidden="true"
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setHoveredIdx(null)}
    >
      <svg
        viewBox={`0 0 ${CHART_W} ${CHART_H}`}
        className="h-full w-full"
        preserveAspectRatio="xMidYMid meet"
      >
        {yTicks.map((t) => (
          <g key={t}>
            <line
              x1={CHART_PAD.left}
              y1={yOf(t)}
              x2={CHART_W - CHART_PAD.right}
              y2={yOf(t)}
              style={{ stroke: colors["--color-elevated"] }}
              strokeDasharray="2 4"
            />
            <text
              x={CHART_PAD.left - 4}
              y={yOf(t)}
              textAnchor="end"
              dominantBaseline="middle"
              style={{ fill: colors["--color-text-secondary"], fontSize: 11 }}
            >
              {t}%
            </text>
          </g>
        ))}

        <line
          x1={CHART_PAD.left}
          y1={CHART_PAD.top + CHART_CH}
          x2={CHART_W - CHART_PAD.right}
          y2={CHART_PAD.top + CHART_CH}
          style={{ stroke: colors["--color-elevated"] }}
        />

        {chartData.map((p, i) =>
          i % xLabelStep === 0 ? (
            <text
              key={i}
              x={xOf(i)}
              y={CHART_H - 4}
              textAnchor="middle"
              style={{ fill: colors["--color-text-secondary"], fontSize: 11 }}
            >
              {p.label}
            </text>
          ) : null,
        )}

        {areaPaths.map((d, si) => (
          <path
            key={SERIES[si].key}
            d={d}
            style={{
              fill: colors[SERIES[si].token],
              stroke: colors[SERIES[si].token],
            }}
            fillOpacity={0.7}
            strokeWidth={1}
          />
        ))}

        {hoveredIdx !== null && (
          <line
            x1={xOf(hoveredIdx)}
            y1={CHART_PAD.top}
            x2={xOf(hoveredIdx)}
            y2={CHART_PAD.top + CHART_CH}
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
            left: `${(xOf(hoveredIdx) / CHART_W) * 100}%`,
            top: 0,
            transform: "translateX(-50%)",
          }}
        >
          <div className="mb-1 font-medium" style={{ color: colors["--color-text-primary"] }}>
            {chartData[hoveredIdx].label}
          </div>
          {SERIES.map((s) => (
            <div key={s.key} className="flex items-center gap-2">
              <span
                className="inline-block h-2 w-2 rounded-sm"
                style={{ backgroundColor: colors[s.token] }}
              />
              <span style={{ color: colors["--color-text-secondary"] }}>
                {s.label}: {formatPercent(chartData[hoveredIdx][s.key])}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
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

  // 1-Year (4-Quarter) Institutional accumulation analysis
  const institutional1YearShift = useMemo(() => {
    if (trend.length < 2) return null;
    const baseIdx = Math.max(0, trend.length - 5);
    const basePoint = trend[baseIdx];
    const latestPoint = trend[trend.length - 1];

    const fiiDelta = (latestPoint.fii_pct ?? 0) - (basePoint.fii_pct ?? 0);
    const diiDelta = (latestPoint.dii_pct ?? 0) - (basePoint.dii_pct ?? 0);
    const totalInstDelta = fiiDelta + diiDelta;
    const quarters = trend.length - 1 - baseIdx;

    return {
      fiiDelta,
      diiDelta,
      totalInstDelta,
      quarters,
      startDate: basePoint.as_of_date,
    };
  }, [trend]);

  // Promoter pledge breakdown
  const pledgeAnalysis = useMemo(() => {
    if (!latest) return null;
    const promoterPct = latest.promoter_pct ?? 0;
    const pledgePct = latest.promoter_pledge_pct ?? 0;
    const unencumberedPct = promoterPct * (1 - pledgePct / 100);

    let riskTier: "clean" | "minimal" | "moderate" | "critical" = "clean";
    if (pledgePct > 20) riskTier = "critical";
    else if (pledgePct > 5) riskTier = "moderate";
    else if (pledgePct > 0) riskTier = "minimal";

    return {
      promoterPct,
      pledgePct,
      unencumberedPct,
      riskTier,
    };
  }, [latest]);

  return (
    <section
      className="flex flex-col gap-6 pt-0 min-h-[360px]"
      aria-labelledby="shareholding-heading"
      data-testid="shareholding-studio"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2
            id="shareholding-heading"
            className="font-display text-section-heading text-text-primary"
          >
            Shareholding Pattern &amp; Institutional Ownership
          </h2>
          <p className="text-xs text-text-secondary mt-0.5">
            Quarterly shareholding evolution, institutional flows, and promoter pledge risk
          </p>
        </div>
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
          {/* Top Quick Series Legend */}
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
                  <dd className="text-body tabular-nums text-text-primary font-bold">
                    {latest ? formatPercent(latest[s.key]) : EM_DASH}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Stacked Area Chart */}
          <div className="rounded-xl border border-border bg-surface p-4">
            <ShareholdingAreaChart chartData={chartData} colors={colors} />
          </div>

          {/* Institutional Shift Analysis & Ownership Radar */}
          {trend.length >= 2 && latest && (
            <div
              className="flex flex-col gap-5 rounded-xl border border-border bg-surface p-5 shadow-sm"
              data-testid="ace-investors-panel"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-3">
                <div>
                  <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-text-primary">
                    Smart-Money &amp; Institutional Ownership Shift (QoQ Trend)
                  </h3>
                  <p className="text-xs text-text-secondary mt-0.5">
                    Sequential institutional flow changes and promoter commitment audit
                  </p>
                </div>
                <span className="text-xs font-mono text-text-secondary">
                  {trend.length} Quarters Monitored
                </span>
              </div>

              {/* QoQ Delta KPI Cards */}
              {(() => {
                const prev = trend[trend.length - 2];
                const fiiDiff = (latest.fii_pct ?? 0) - (prev.fii_pct ?? 0);
                const diiDiff = (latest.dii_pct ?? 0) - (prev.dii_pct ?? 0);
                const promDiff = (latest.promoter_pct ?? 0) - (prev.promoter_pct ?? 0);
                const pubDiff = (latest.public_pct ?? 0) - (prev.public_pct ?? 0);

                return (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3.5 rounded-lg border border-border bg-surface-muted/30 flex flex-col gap-1">
                      <span className="text-[11px] font-semibold uppercase text-text-secondary">Promoter Stake</span>
                      <span className="text-sm sm:text-base font-bold font-mono text-text-primary">
                        {formatPercent(latest.promoter_pct)}
                      </span>
                      <span className={`text-xs font-semibold ${promDiff >= 0 ? "text-gain" : "text-loss"}`}>
                        {promDiff >= 0 ? `+${promDiff.toFixed(2)}%` : `${promDiff.toFixed(2)}%`} QoQ
                      </span>
                    </div>

                    <div className="p-3.5 rounded-lg border border-border bg-surface-muted/30 flex flex-col gap-1">
                      <span className="text-[11px] font-semibold uppercase text-text-secondary">FII / FPI Holding</span>
                      <span className="text-sm sm:text-base font-bold font-mono text-text-primary">
                        {formatPercent(latest.fii_pct)}
                      </span>
                      <span className={`text-xs font-semibold ${fiiDiff >= 0 ? "text-gain" : "text-loss"}`}>
                        {fiiDiff >= 0 ? `+${fiiDiff.toFixed(2)}%` : `${fiiDiff.toFixed(2)}%`} QoQ
                      </span>
                    </div>

                    <div className="p-3.5 rounded-lg border border-border bg-surface-muted/30 flex flex-col gap-1">
                      <span className="text-[11px] font-semibold uppercase text-text-secondary">DII / Mutual Funds</span>
                      <span className="text-sm sm:text-base font-bold font-mono text-text-primary">
                        {formatPercent(latest.dii_pct)}
                      </span>
                      <span className={`text-xs font-semibold ${diiDiff >= 0 ? "text-gain" : "text-loss"}`}>
                        {diiDiff >= 0 ? `+${diiDiff.toFixed(2)}%` : `${diiDiff.toFixed(2)}%`} QoQ
                      </span>
                    </div>

                    <div className="p-3.5 rounded-lg border border-border bg-surface-muted/30 flex flex-col gap-1">
                      <span className="text-[11px] font-semibold uppercase text-text-secondary">Retail &amp; Public</span>
                      <span className="text-sm sm:text-base font-bold font-mono text-text-primary">
                        {formatPercent(latest.public_pct)}
                      </span>
                      <span className={`text-xs font-semibold ${pubDiff <= 0 ? "text-gain" : "text-loss"}`}>
                        {pubDiff >= 0 ? `+${pubDiff.toFixed(2)}%` : `${pubDiff.toFixed(2)}%`} QoQ
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* 1-Year Shift & Promoter Pledge Summary Row */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
                {/* 1-Year Institutional Accumulation */}
                {institutional1YearShift && (
                  <div className="flex flex-col justify-between p-3.5 rounded-lg border border-border bg-surface-muted/20">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">
                        Trailing {institutional1YearShift.quarters}-Quarter Smart Money Flow
                      </span>
                      <div className="flex items-center gap-2 mt-1.5">
                        <span className="text-base font-bold font-mono text-text-primary">
                          {institutional1YearShift.totalInstDelta >= 0 ? "+" : ""}
                          {institutional1YearShift.totalInstDelta.toFixed(2)}%
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-xs font-semibold ${
                            institutional1YearShift.totalInstDelta > 0.5
                              ? "bg-gain/10 text-gain border border-gain/30"
                              : institutional1YearShift.totalInstDelta < -0.5
                              ? "bg-loss/10 text-loss border border-loss/30"
                              : "bg-surface-muted text-text-secondary border border-border"
                          }`}
                        >
                          {institutional1YearShift.totalInstDelta > 0.5
                            ? "Institutional Accumulation"
                            : institutional1YearShift.totalInstDelta < -0.5
                            ? "Institutional Distribution"
                            : "Stable Institutional Base"}
                        </span>
                      </div>
                    </div>
                    <p className="text-[11px] text-text-secondary mt-2">
                      FII: {institutional1YearShift.fiiDelta >= 0 ? "+" : ""}{institutional1YearShift.fiiDelta.toFixed(2)}% | DII: {institutional1YearShift.diiDelta >= 0 ? "+" : ""}{institutional1YearShift.diiDelta.toFixed(2)}% since {formatDate(institutional1YearShift.startDate)}
                    </p>
                  </div>
                )}

                {/* Promoter Pledge Encumbrance */}
                {pledgeAnalysis && (
                  <div className="flex flex-col justify-between p-3.5 rounded-lg border border-border bg-surface-muted/20">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">
                        Promoter Pledge Encumbrance Audit
                      </span>
                      <div className="flex items-center gap-2 mt-1.5">
                        <span className="text-base font-bold font-mono text-text-primary">
                          {formatPercent(pledgeAnalysis.pledgePct)} Pledged
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-xs font-semibold ${
                            pledgeAnalysis.riskTier === "clean"
                              ? "bg-gain/10 text-gain border border-gain/30"
                              : pledgeAnalysis.riskTier === "minimal"
                              ? "bg-gain/10 text-gain border border-gain/30"
                              : pledgeAnalysis.riskTier === "moderate"
                              ? "bg-warning/15 text-warning border border-warning/30"
                              : "bg-loss/10 text-loss border border-loss/30"
                          }`}
                        >
                          {pledgeAnalysis.riskTier === "clean"
                            ? "Zero Pledge (Clean)"
                            : pledgeAnalysis.riskTier === "minimal"
                            ? "Minimal Pledge (<5%)"
                            : pledgeAnalysis.riskTier === "moderate"
                            ? "Moderate Pledge"
                            : "High Pledge Alert (>20%)"}
                        </span>
                      </div>
                    </div>
                    <p className="text-[11px] text-text-secondary mt-2">
                      Net Unencumbered Promoter Stake: <span className="font-mono font-bold text-text-primary">{pledgeAnalysis.unencumberedPct.toFixed(2)}%</span> of total shares
                    </p>
                  </div>
                )}
              </div>

              {/* Multi-Quarter Historical Matrix Table */}
              <div className="flex flex-col gap-2 pt-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">
                  Quarter-by-Quarter Shareholding History
                </span>
                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full border-collapse text-table-cell">
                    <thead>
                      <tr className="border-b border-border bg-base/50 text-left text-label uppercase text-text-secondary">
                        <th scope="col" className="py-2.5 px-3 whitespace-nowrap">Quarter Date</th>
                        <th scope="col" className="py-2.5 px-3 text-right whitespace-nowrap">Promoter %</th>
                        <th scope="col" className="py-2.5 px-3 text-right whitespace-nowrap">FII / FPI %</th>
                        <th scope="col" className="py-2.5 px-3 text-right whitespace-nowrap">DII %</th>
                        <th scope="col" className="py-2.5 px-3 text-right whitespace-nowrap">Public %</th>
                        <th scope="col" className="py-2.5 px-3 text-right whitespace-nowrap">Pledge %</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...trend].reverse().slice(0, 8).map((point, idx, arr) => {
                        const nextOlder = arr[idx + 1];
                        const promDelta = nextOlder ? (point.promoter_pct ?? 0) - (nextOlder.promoter_pct ?? 0) : null;
                        const fiiDelta = nextOlder ? (point.fii_pct ?? 0) - (nextOlder.fii_pct ?? 0) : null;
                        const diiDelta = nextOlder ? (point.dii_pct ?? 0) - (nextOlder.dii_pct ?? 0) : null;

                        return (
                          <tr
                            key={point.as_of_date}
                            className="border-b border-border/40 last:border-b-0 hover:bg-base/30 transition-colors"
                          >
                            <td className="py-2.5 px-3 whitespace-nowrap tabular-nums font-medium text-text-primary">
                              {formatDate(point.as_of_date)}
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums font-mono font-semibold text-text-primary">
                              {formatPercent(point.promoter_pct)}
                              {promDelta !== null && Math.abs(promDelta) > 0.01 && (
                                <span className={`ml-1.5 text-[10px] ${promDelta >= 0 ? "text-gain" : "text-loss"}`}>
                                  {promDelta >= 0 ? `+${promDelta.toFixed(2)}` : promDelta.toFixed(2)}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums font-mono font-semibold text-text-primary">
                              {formatPercent(point.fii_pct)}
                              {fiiDelta !== null && Math.abs(fiiDelta) > 0.01 && (
                                <span className={`ml-1.5 text-[10px] ${fiiDelta >= 0 ? "text-gain" : "text-loss"}`}>
                                  {fiiDelta >= 0 ? `+${fiiDelta.toFixed(2)}` : fiiDelta.toFixed(2)}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums font-mono font-semibold text-text-primary">
                              {formatPercent(point.dii_pct)}
                              {diiDelta !== null && Math.abs(diiDelta) > 0.01 && (
                                <span className={`ml-1.5 text-[10px] ${diiDelta >= 0 ? "text-gain" : "text-loss"}`}>
                                  {diiDelta >= 0 ? `+${diiDelta.toFixed(2)}` : diiDelta.toFixed(2)}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums font-mono text-text-secondary">
                              {formatPercent(point.public_pct)}
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums font-mono">
                              {point.promoter_pledge_pct !== null && point.promoter_pledge_pct > 0 ? (
                                <span className="font-semibold text-warning">
                                  {formatPercent(point.promoter_pledge_pct)}
                                </span>
                              ) : (
                                <span className="text-text-secondary">0.00%</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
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
