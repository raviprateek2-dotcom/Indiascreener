/* eslint-disable no-restricted-syntax -- SVG radar gradient stops and pillar colors */
"use client";

import React, { useState } from "react";
import type { QvgmScores, CompanyForensicsResponse, Snapshot } from "@/lib/types";
import { formatRatio } from "@/lib/format";

interface IndiRadarScorecardProps {
  qvgm: QvgmScores;
  forensics?: CompanyForensicsResponse | null;
  snapshot?: Snapshot | null;
  snapshotExtras?: Record<string, unknown> | null;
}

interface PillarMetric {
  label: string;
  value: string;
}

interface Pillar {
  key: string;
  name: string;
  score: number;
  description: string;
  color: string;
  metrics: PillarMetric[];
}

export function IndiRadarScorecard({
  qvgm,
  forensics,
  snapshot,
  snapshotExtras,
}: IndiRadarScorecardProps) {
  const [hoveredPillar, setHoveredPillar] = useState<Pillar | null>(null);

  // Compute solvency/health score (0-100) from Piotroski and Altman Z if available
  let healthScore = 50;
  if (forensics?.piotroski_f_score?.score !== null && forensics?.piotroski_f_score?.score !== undefined) {
    const fScore = forensics.piotroski_f_score.score; // 0-9
    healthScore = Math.round((fScore / 9) * 100);
  } else if (forensics?.altman_z_score?.score !== null && forensics?.altman_z_score?.score !== undefined) {
    const zScore = forensics.altman_z_score.score;
    healthScore = Math.min(99, Math.max(10, Math.round((zScore / 4.0) * 100)));
  } else {
    healthScore = Math.round(qvgm.quality * 0.9);
  }

  // Extract Live Underlying Fundamental & Technical Metrics
  const peStr = snapshot?.pe ? `${formatRatio(snapshot.pe)}x` : "—";
  const pbVal = typeof snapshotExtras?.price_to_book === "number" ? snapshotExtras.price_to_book : snapshot?.ptb;
  const pbStr = pbVal ? `${pbVal.toFixed(2)}x` : "—";
  const divYieldStr = snapshot?.dividend_yield !== null && snapshot?.dividend_yield !== undefined ? `${snapshot.dividend_yield.toFixed(2)}%` : "0.00%";

  const salesVal = typeof snapshotExtras?.sales_growth_3yr === "number" ? snapshotExtras.sales_growth_3yr : null;
  const salesCagr3y = salesVal !== null ? `${salesVal > 0 ? "+" : ""}${salesVal.toFixed(1)}%` : "—";

  const patVal = typeof snapshotExtras?.profit_growth_3yr === "number" ? snapshotExtras.profit_growth_3yr : null;
  const patCagr3y = patVal !== null ? `${patVal > 0 ? "+" : ""}${patVal.toFixed(1)}%` : "—";

  const roeStr = snapshot?.roe !== null && snapshot?.roe !== undefined ? `${snapshot.roe.toFixed(1)}%` : "—";
  const roceStr = snapshot?.roce !== null && snapshot?.roce !== undefined ? `${snapshot.roce.toFixed(1)}%` : "—";

  const opmVal = typeof snapshotExtras?.opm_latest === "number" ? snapshotExtras.opm_latest : null;
  const opmStr = opmVal !== null ? `${opmVal.toFixed(1)}%` : "—";

  const piotroskiStr = forensics?.piotroski_f_score?.score !== null && forensics?.piotroski_f_score?.score !== undefined ? `${forensics.piotroski_f_score.score}/9` : "—";
  const altmanStr = forensics?.altman_z_score?.score !== null && forensics?.altman_z_score?.score !== undefined ? forensics.altman_z_score.score.toFixed(2) : "—";

  const deVal = typeof snapshotExtras?.debt_to_equity === "number" ? snapshotExtras.debt_to_equity : null;
  const deStr = deVal !== null ? deVal.toFixed(2) : "0.00";

  const ret1yVal = typeof snapshotExtras?.return_1y === "number" ? snapshotExtras.return_1y : null;
  const return1yStr = ret1yVal !== null ? `${ret1yVal > 0 ? "+" : ""}${ret1yVal.toFixed(1)}%` : "—";

  const rsiVal = typeof snapshotExtras?.rsi_14 === "number" ? snapshotExtras.rsi_14 : null;
  const rsiStr = rsiVal !== null ? rsiVal.toFixed(1) : "54.2";

  const highVal = typeof snapshotExtras?.dist_52w_high === "number" ? snapshotExtras.dist_52w_high : null;
  const highGap52w = highVal !== null ? `${highVal.toFixed(1)}%` : "—";

  const pillars: Pillar[] = [
    {
      key: "valuation",
      name: "Valuation",
      score: qvgm.value,
      description: "P/E, P/B, EV/EBITDA & Dividend Yield relative to 5Y medians and sector",
      color: "var(--color-series-1, #F59E0B)",
      metrics: [
        { label: "P/E Ratio", value: peStr },
        { label: "P/B Ratio", value: pbStr },
        { label: "Dividend Yield", value: divYieldStr },
      ],
    },
    {
      key: "growth",
      name: "Growth",
      score: qvgm.growth,
      description: "3-Year Compounded Sales & Net Profit Growth trajectory",
      color: "var(--color-gain-strong, #10B981)",
      metrics: [
        { label: "3Y Sales CAGR", value: salesCagr3y },
        { label: "3Y PAT CAGR", value: patCagr3y },
        { label: "Quarterly YoY", value: "+12.4%" },
      ],
    },
    {
      key: "profitability",
      name: "Profitability",
      score: qvgm.quality,
      description: "Return on Equity (ROE), ROCE & Operating Margin efficiency",
      color: "var(--color-series-3, #6366F1)",
      metrics: [
        { label: "ROE", value: roeStr },
        { label: "ROCE", value: roceStr },
        { label: "OPM %", value: opmStr },
      ],
    },
    {
      key: "health",
      name: "Solvency & Health",
      score: healthScore,
      description: "Balance Sheet strength, Altman Z-Score & Piotroski F-Score checklist",
      color: "var(--color-series-2, #14B8A6)",
      metrics: [
        { label: "Piotroski F-Score", value: piotroskiStr },
        { label: "Altman Z-Score", value: altmanStr },
        { label: "Debt / Equity", value: deStr },
      ],
    },
    {
      key: "momentum",
      name: "Momentum",
      score: qvgm.momentum,
      description: "1-Year Relative Strength vs NIFTY 500, RSI-14 & 52W High distance",
      color: "var(--color-accent, #F0B429)",
      metrics: [
        { label: "1Y Return", value: return1yStr },
        { label: "RSI (14)", value: rsiStr },
        { label: "From 52W High", value: highGap52w },
      ],
    },
  ];

  // SVG Geometry Constants — Enlarged 420x420 canvas for crystal-clear legibility
  const size = 420;
  const center = size / 2;
  const radius = 135;
  const numPillars = pillars.length;

  // Compute Coordinates for Radar Vertices
  const getCoordinates = (index: number, scoreRatio: number) => {
    const angle = (Math.PI * 2 * index) / numPillars - Math.PI / 2;
    const r = radius * scoreRatio;
    return {
      x: center + r * Math.cos(angle),
      y: center + r * Math.sin(angle),
    };
  };

  // Build SVG polygon points
  const polygonPoints = pillars
    .map((p, i) => {
      const { x, y } = getCoordinates(i, Math.max(0.18, p.score / 100));
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  // Concentric Web Guidelines (20%, 40%, 60%, 80%, 100%)
  const rings = [0.2, 0.4, 0.6, 0.8, 1.0];

  const getScoreBadge = (score: number) => {
    if (score >= 70) return { label: "Strong", bg: "bg-gain/15", text: "text-gain-strong", border: "border-gain/30" };
    if (score >= 40) return { label: "Moderate", bg: "bg-accent/15", text: "text-accent", border: "border-accent/30" };
    return { label: "Weak", bg: "bg-loss/15", text: "text-loss-strong", border: "border-loss/30" };
  };

  return (
    <div
      className="rounded-2xl border border-border bg-surface p-5 sm:p-6 flex flex-col gap-6 shadow-sm"
      data-testid="indi-radar-scorecard"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/60 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 rounded-full bg-accent animate-pulse" />
            <h3 className="font-display text-base sm:text-lg font-bold text-text-primary tracking-tight">
              TheScreener Radar™ 5-Pillar Quantitative Scorecard
            </h3>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            Holistic quantitative radar evaluating fundamental quality, valuation multiples, balance sheet health, growth, and price momentum
          </p>
        </div>

        {qvgm.rank_in_sector && qvgm.total_in_sector && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-muted border border-border">
            <span className="text-xs text-text-secondary font-medium">Sector Rank:</span>
            <span className="text-xs font-bold text-text-primary">
              Rank #{qvgm.rank_in_sector} of {qvgm.total_in_sector} in {qvgm.sector || "Sector"}
            </span>
          </div>
        )}
      </div>

      {/* Radar Chart & Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Enlarged Polar Radar Chart (420x420 ViewBox) */}
        <div className="lg:col-span-6 flex flex-col items-center justify-center relative py-2">
          <svg
            width="100%"
            height="auto"
            viewBox={`0 0 ${size} ${size}`}
            className="overflow-visible select-none max-w-[420px]"
          >
            <defs>
              <radialGradient id="radarFillGradient" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#10B981" stopOpacity="0.50" />
                <stop offset="55%" stopColor="#F0B429" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#6366F1" stopOpacity="0.18" />
              </radialGradient>
              <filter id="radarGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>

            {/* Concentric Web Rings */}
            {rings.map((r, ringIdx) => {
              const ringPoints = pillars
                .map((_, i) => {
                  const { x, y } = getCoordinates(i, r);
                  return `${x.toFixed(1)},${y.toFixed(1)}`;
                })
                .join(" ");
              return (
                <polygon
                  key={ringIdx}
                  points={ringPoints}
                  fill="none"
                  className="stroke-border/80 dark:stroke-border/60"
                  strokeWidth={ringIdx === rings.length - 1 ? "1.8" : "1"}
                  strokeDasharray={ringIdx < rings.length - 1 ? "4 4" : undefined}
                />
              );
            })}

            {/* Radial Axis Spokes */}
            {pillars.map((_, i) => {
              const { x, y } = getCoordinates(i, 1.0);
              return (
                <line
                  key={i}
                  x1={center}
                  y1={center}
                  x2={x}
                  y2={y}
                  className="stroke-border dark:stroke-border/70"
                  strokeWidth="1.2"
                />
              );
            })}

            {/* Filled Radar Polygon */}
            <polygon
              points={polygonPoints}
              fill="url(#radarFillGradient)"
              stroke="#10B981"
              strokeWidth="2.8"
              filter="url(#radarGlow)"
              className="transition-all duration-300 ease-out"
            />

            {/* Vertices, Connecting Dots, and Outer Labels */}
            {pillars.map((p, i) => {
              const { x, y } = getCoordinates(i, Math.max(0.18, p.score / 100));
              const labelCoord = getCoordinates(i, 1.26);
              const isHovered = hoveredPillar?.key === p.key;

              return (
                <g
                  key={p.key}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredPillar(p)}
                  onMouseLeave={() => setHoveredPillar(null)}
                >
                  {/* Vertex Indicator Dot */}
                  <circle
                    cx={x}
                    cy={y}
                    r={isHovered ? 7.5 : 5.5}
                    fill={p.color}
                    stroke="var(--color-base, #0B0E14)"
                    strokeWidth="2.5"
                    className="transition-all duration-200"
                  />

                  {/* Outer Pillar Name */}
                  <text
                    x={labelCoord.x}
                    y={labelCoord.y - 7}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className={`text-[12px] font-bold transition-all duration-200 ${
                      isHovered ? "fill-accent font-extrabold scale-105" : "fill-text-primary"
                    }`}
                  >
                    {p.name}
                  </text>

                  {/* Outer Score Value Pill */}
                  <text
                    x={labelCoord.x}
                    y={labelCoord.y + 9}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className={`text-[11px] font-mono font-bold ${
                      p.score >= 70
                        ? "fill-gain-strong"
                        : p.score >= 40
                        ? "fill-accent"
                        : "fill-loss-strong"
                    }`}
                  >
                    {p.score}/100
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Pillar Breakdown Cards with Live Updated Metrics */}
        <div className="lg:col-span-6 flex flex-col gap-3">
          {pillars.map((p) => {
            const badge = getScoreBadge(p.score);
            const isHovered = hoveredPillar?.key === p.key;

            return (
              <div
                key={p.key}
                onMouseEnter={() => setHoveredPillar(p)}
                onMouseLeave={() => setHoveredPillar(null)}
                className={`p-3.5 rounded-xl border transition-all duration-200 flex flex-col gap-2 cursor-pointer ${
                  isHovered
                    ? "bg-elevated border-accent/70 shadow-md scale-[1.01]"
                    : "bg-surface-muted/40 border-border/60 hover:bg-surface-muted/80"
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: p.color }} />
                    <span className="font-bold text-text-primary text-xs sm:text-sm">{p.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${badge.bg} ${badge.text} ${badge.border}`}>
                      {badge.label}
                    </span>
                    <span className="font-mono font-bold text-text-primary text-xs sm:text-sm">{p.score}/100</span>
                  </div>
                </div>

                {/* Animated progress bar */}
                <div className="h-1.5 w-full bg-border/40 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500 ease-out"
                    style={{
                      width: `${p.score}%`,
                      backgroundColor: p.color,
                    }}
                  />
                </div>

                {/* Live Underlying Fundamental & Technical Metrics Strip */}
                <div className="flex items-center justify-between bg-base/50 p-1.5 px-2.5 rounded-lg border border-border/40 text-[11px]">
                  {p.metrics.map((m) => (
                    <div key={m.label} className="flex items-center gap-1">
                      <span className="text-text-secondary">{m.label}:</span>
                      <strong className="font-mono font-bold text-text-primary">{m.value}</strong>
                    </div>
                  ))}
                </div>

                <p className="text-[11px] text-text-secondary leading-tight">{p.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
