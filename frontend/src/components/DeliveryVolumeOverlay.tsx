"use client";

import React, { useState, useMemo } from "react";
import {
  BarChart2,
  Sparkles,
  Flame,
  Layers,
  ArrowUpRight,
} from "lucide-react";
import { formatPercent, formatDate } from "@/lib/format";
import type { DeliveryVolumePoint } from "@/lib/types";

interface DeliveryVolumeOverlayProps {
  data: DeliveryVolumePoint[];
  symbol: string;
  companyName: string;
}

export function DeliveryVolumeOverlay({
  data,
  symbol,
  companyName,
}: DeliveryVolumeOverlayProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [showTableAlternative, setShowTableAlternative] = useState(false);

  const stats = useMemo(() => {
    if (data.length === 0) {
      return {
        latestDeliveryPct: 0,
        avg20dDeliveryPct: 0,
        accumulationDaysCount: 0,
        tier: "Neutral",
      };
    }

    const latest = data[data.length - 1];
    const latestDeliveryPct = latest?.delivery_pct ?? 0;
    const avg20dDeliveryPct = latest?.delivery_ma_20d ?? 0;

    let accumulationDaysCount = 0;
    for (const p of data) {
      if (p.is_institutional_accumulation) {
        accumulationDaysCount++;
      }
    }

    let tier = "Moderate Delivery";
    if (latestDeliveryPct >= 65 || accumulationDaysCount >= 3) {
      tier = "Strong Institutional Accumulation 🔥";
    } else if (latestDeliveryPct <= 30) {
      tier = "High Speculative / Intraday Churn";
    }

    return {
      latestDeliveryPct,
      avg20dDeliveryPct,
      accumulationDaysCount,
      tier,
    };
  }, [data]);

  const activePoint = hoveredIndex !== null ? data[hoveredIndex] : data[data.length - 1];

  if (data.length === 0) {
    return (
      <div
        className="rounded-xl border border-border bg-surface p-6 flex flex-col items-center justify-center text-center gap-3"
        data-testid="delivery-volume-empty"
      >
        <BarChart2 className="w-8 h-8 text-text-secondary" />
        <h3 className="text-base font-bold text-text-primary">
          NSE Delivery Volume &amp; Institutional Accumulation
        </h3>
        <p className="text-xs text-text-secondary max-w-md">
          Historical delivery volume statistics are currently compiling for {symbol}.
        </p>
      </div>
    );
  }

  // Chart layout calculations
  const chartHeight = 220;
  const paddingX = 12;
  const paddingY = 24;
  const maxDeliveryPct = 100;

  return (
    <div
      className="flex flex-col gap-5 rounded-2xl border border-border/80 bg-surface p-5 sm:p-6 shadow-xs"
      data-testid="delivery-volume-overlay"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/60 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-display text-section-heading text-text-primary">
              NSE Delivery Volume &amp; Institutional Accumulation Studio
            </h2>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-series-3/15 text-series-3 border border-series-3/30">
              <Sparkles className="w-3 h-3" /> Smart Money Flow
            </span>
          </div>
          <p className="text-xs text-text-secondary mt-1">
            Tracks real settled delivery quantity vs intraday churning for {companyName} ({symbol}), pinpointing high-conviction institutional accumulation days.
          </p>
        </div>

        {/* Action Toggle */}
        <button
          type="button"
          onClick={() => setShowTableAlternative((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border/80 bg-surface hover:bg-elevated text-text-secondary hover:text-text-primary text-xs font-semibold transition-colors press-scale"
        >
          <Layers className="w-3.5 h-3.5" />
          <span>{showTableAlternative ? "Show Interactive Chart" : "Show Tabular Audit"}</span>
        </button>
      </div>

      {/* KPI Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl border border-border/70 bg-elevated/30 flex flex-col gap-1">
          <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider">
            Latest Delivery %
          </span>
          <span className="text-base sm:text-lg font-bold font-mono text-gain-strong flex items-center gap-1">
            <ArrowUpRight className="w-4 h-4 text-gain" />
            {formatPercent(stats.latestDeliveryPct)}
          </span>
        </div>

        <div className="p-3.5 rounded-xl border border-border/70 bg-elevated/30 flex flex-col gap-1">
          <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider">
            20-Day Delivery MA
          </span>
          <span className="text-base sm:text-lg font-bold font-mono text-text-primary">
            {formatPercent(stats.avg20dDeliveryPct)}
          </span>
        </div>

        <div className="p-3.5 rounded-xl border border-border/70 bg-elevated/30 flex flex-col gap-1">
          <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider">
            Accumulation Days (30D)
          </span>
          <span className="text-base sm:text-lg font-bold font-mono text-accent flex items-center gap-1">
            <Flame className="w-4 h-4" />
            {stats.accumulationDaysCount} Sessions
          </span>
        </div>

        <div className="p-3.5 rounded-xl border border-border/70 bg-elevated/30 flex flex-col gap-1">
          <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider">
            Accumulation Regime
          </span>
          <span className="text-xs sm:text-sm font-bold text-text-primary mt-0.5 truncate">
            {stats.tier}
          </span>
        </div>
      </div>

      {/* Chart vs Table View */}
      {showTableAlternative ? (
        <div className="overflow-x-auto rounded-xl border border-border/70">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-elevated/50 text-text-secondary">
                <th className="py-2.5 px-3 font-semibold">Date</th>
                <th className="py-2.5 px-3 font-semibold text-right">Traded Volume</th>
                <th className="py-2.5 px-3 font-semibold text-right">Delivery Volume</th>
                <th className="py-2.5 px-3 font-semibold text-right">Delivery %</th>
                <th className="py-2.5 px-3 font-semibold text-right">5D Delivery MA</th>
                <th className="py-2.5 px-3 font-semibold text-right">20D Delivery MA</th>
                <th className="py-2.5 px-3 font-semibold text-center">Institutional Signal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {data.map((row) => (
                <tr
                  key={row.date}
                  className={`hover:bg-elevated/40 transition-colors ${
                    row.is_institutional_accumulation ? "bg-accent/5 font-semibold" : ""
                  }`}
                >
                  <td className="py-2.5 px-3 font-mono">{formatDate(row.date)}</td>
                  <td className="py-2.5 px-3 text-right font-mono">
                    {row.traded_quantity.toLocaleString("en-IN")}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-gain-strong">
                    {row.delivery_quantity.toLocaleString("en-IN")}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold">
                    {formatPercent(row.delivery_pct)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-accent">
                    {formatPercent(row.delivery_ma_5d)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-text-secondary">
                    {formatPercent(row.delivery_ma_20d)}
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    {row.is_institutional_accumulation ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-accent/20 text-accent uppercase">
                        <Flame className="w-2.5 h-2.5" /> Accumulation
                      </span>
                    ) : (
                      <span className="text-text-secondary text-[11px]">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {/* Active Hover Reading Tooltip */}
          {activePoint && (
            <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-elevated/40 border border-border/70 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-text-primary">
                  {formatDate(activePoint.date)}
                </span>
                {activePoint.is_institutional_accumulation && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-accent/20 text-accent uppercase tracking-wider">
                    <Flame className="w-3 h-3" /> Institutional Accumulation Day
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
                <div>
                  <span className="text-text-secondary mr-1.5">Delivery:</span>
                  <span className="font-bold text-gain-strong">
                    {formatPercent(activePoint.delivery_pct)}
                  </span>
                </div>
                <div>
                  <span className="text-text-secondary mr-1.5">5D MA:</span>
                  <span className="font-bold text-accent">
                    {formatPercent(activePoint.delivery_ma_5d)}
                  </span>
                </div>
                <div>
                  <span className="text-text-secondary mr-1.5">20D MA:</span>
                  <span className="font-bold text-text-secondary">
                    {formatPercent(activePoint.delivery_ma_20d)}
                  </span>
                </div>
                <div>
                  <span className="text-text-secondary mr-1.5">Deliv Qty:</span>
                  <span className="font-bold text-text-primary">
                    {activePoint.delivery_quantity.toLocaleString("en-IN")}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* SVG Interactive Delivery % Bars & Moving Average Curves */}
          <div className="relative w-full h-[220px] bg-elevated/20 rounded-xl border border-border/60 p-2 select-none">
            <svg
              className="w-full h-full overflow-visible"
              viewBox={`0 0 ${data.length * 28 + paddingX * 2} ${chartHeight}`}
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id="deliveryGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-gain)" stopOpacity="0.8" />
                  <stop offset="100%" stopColor="var(--color-gain)" stopOpacity="0.2" />
                </linearGradient>
                <linearGradient id="accumGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.9" />
                  <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0.3" />
                </linearGradient>
              </defs>

              {/* Grid Horizontal Guidelines (25%, 50%, 65% Accumulation Threshold, 75%) */}
              {[25, 50, 65, 75].map((level) => {
                const y = chartHeight - paddingY - (level / maxDeliveryPct) * (chartHeight - paddingY * 2);
                const isThreshold = level === 65;
                return (
                  <g key={level}>
                    <line
                      x1="0"
                      y1={y}
                      x2={data.length * 28 + paddingX * 2}
                      y2={y}
                      stroke={isThreshold ? "var(--color-accent)" : "var(--color-border)"}
                      strokeWidth={isThreshold ? 1.5 : 0.8}
                      strokeDasharray={isThreshold ? "4 3" : "2 2"}
                      opacity={isThreshold ? 0.6 : 0.4}
                    />
                    <text
                      x="4"
                      y={y - 3}
                      fill={isThreshold ? "var(--color-accent)" : "var(--color-text-secondary)"}
                      fontSize="9"
                      fontWeight={isThreshold ? "bold" : "normal"}
                    >
                      {level}% {isThreshold ? "Accumulation Baseline" : ""}
                    </text>
                  </g>
                );
              })}

              {/* Delivery Bars */}
              {data.map((d, i) => {
                const barWidth = 16;
                const x = paddingX + i * 28 + 6;
                const barHeight = (d.delivery_pct / maxDeliveryPct) * (chartHeight - paddingY * 2);
                const y = chartHeight - paddingY - barHeight;
                const isHovered = hoveredIndex === i;

                return (
                  <g
                    key={d.date}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIndex(i)}
                    onMouseLeave={() => setHoveredIndex(null)}
                  >
                    <rect
                      x={x}
                      y={y}
                      width={barWidth}
                      height={Math.max(barHeight, 2)}
                      rx={3}
                      fill={d.is_institutional_accumulation ? "url(#accumGrad)" : "url(#deliveryGrad)"}
                      stroke={
                        isHovered
                          ? "var(--color-text-primary)"
                          : d.is_institutional_accumulation
                          ? "var(--color-accent)"
                          : "none"
                      }
                      strokeWidth={isHovered ? 1.5 : 1}
                      opacity={hoveredIndex !== null && !isHovered ? 0.4 : 1}
                      className="transition-opacity duration-150"
                    />

                    {/* Accumulation Flame Icon Above Bar */}
                    {d.is_institutional_accumulation && (
                      <circle
                        cx={x + barWidth / 2}
                        cy={y - 8}
                        r={4}
                        fill="var(--color-accent)"
                      />
                    )}
                  </g>
                );
              })}

              {/* 5-Day Delivery Moving Average Path */}
              {data.length > 1 && (
                <path
                  d={data
                    .map((d, i) => {
                      const x = paddingX + i * 28 + 14;
                      const y =
                        chartHeight - paddingY - (d.delivery_ma_5d / maxDeliveryPct) * (chartHeight - paddingY * 2);
                      return `${i === 0 ? "M" : "L"} ${x} ${y}`;
                    })
                    .join(" ")}
                  fill="none"
                  stroke="var(--color-accent)"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* 20-Day Delivery Moving Average Path */}
              {data.length > 1 && (
                <path
                  d={data
                    .map((d, i) => {
                      const x = paddingX + i * 28 + 14;
                      const y =
                        chartHeight - paddingY - (d.delivery_ma_20d / maxDeliveryPct) * (chartHeight - paddingY * 2);
                      return `${i === 0 ? "M" : "L"} ${x} ${y}`;
                    })
                    .join(" ")}
                  fill="none"
                  stroke="var(--color-series-4)"
                  strokeWidth="1.5"
                  strokeDasharray="3 3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </svg>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] text-text-secondary px-2">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-gain/80" />
                <span>Daily Delivery %</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-accent" />
                <span>Accumulation Session (&ge;65% Deliv + Surge)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-accent" />
                <span>5-Day Delivery MA</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-0.5 border-t border-dashed border-series-4" />
                <span>20-Day Delivery MA</span>
              </div>
            </div>

            <span className="italic">Hover any session to inspect exact settled volumes</span>
          </div>
        </div>
      )}
    </div>
  );
}
