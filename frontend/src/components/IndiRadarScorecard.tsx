"use client";

import React, { useState } from "react";
import type { QvgmScores, CompanyForensicsResponse } from "@/lib/types";

interface IndiRadarScorecardProps {
  qvgm: QvgmScores;
  forensics?: CompanyForensicsResponse | null;
}

interface Pillar {
  key: string;
  name: string;
  score: number;
  description: string;
  color: string;
}

export function IndiRadarScorecard({ qvgm, forensics }: IndiRadarScorecardProps) {
  const [hoveredPillar, setHoveredPillar] = useState<Pillar | null>(null);

  // Compute solvency/health score (0-100) from Piotroski and Altman Z if available
  let healthScore = 50;
  if (forensics?.piotroski_f_score?.score !== null && forensics?.piotroski_f_score?.score !== undefined) {
    const fScore = forensics.piotroski_f_score.score; // 0-9
    healthScore = Math.round((fScore / 9) * 100);
  } else if (forensics?.altman_z_score?.score !== null && forensics?.altman_z_score?.score !== undefined) {
    const zScore = forensics.altman_z_score.score;
    // z > 2.9 is safe (80+), z < 1.23 is distress (<40)
    healthScore = Math.min(99, Math.max(10, Math.round((zScore / 4.0) * 100)));
  } else {
    healthScore = Math.round(qvgm.quality * 0.9);
  }

  const pillars: Pillar[] = [
    {
      key: "valuation",
      name: "Valuation",
      score: qvgm.value,
      description: "P/E, P/B, EV/EBITDA & Dividend Yield relative to 5Y medians and sector",
      color: "rgb(var(--color-accent))",
    },
    {
      key: "growth",
      name: "Growth",
      score: qvgm.growth,
      description: "3-Year Compounded Sales & Net Profit Growth trajectory",
      color: "rgb(var(--color-gain))",
    },
    {
      key: "profitability",
      name: "Profitability",
      score: qvgm.quality,
      description: "Return on Equity (ROE), ROCE & Operating Margin efficiency",
      color: "rgb(var(--color-accent))",
    },
    {
      key: "health",
      name: "Solvency & Health",
      score: healthScore,
      description: "Balance Sheet strength, Altman Z-Score & Piotroski F-Score checklist",
      color: "rgb(var(--color-accent-muted))",
    },
    {
      key: "momentum",
      name: "Momentum",
      score: qvgm.momentum,
      description: "1-Year Relative Strength vs NIFTY 500, RSI-14 & 52W High distance",
      color: "rgb(var(--color-accent))",
    },
  ];

  // SVG Geometry Constants
  const size = 260;
  const center = size / 2;
  const radius = 95;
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
      const { x, y } = getCoordinates(i, Math.max(0.12, p.score / 100));
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  // Concentric Web Guidelines (20%, 40%, 60%, 80%, 100%)
  const rings = [0.2, 0.4, 0.6, 0.8, 1.0];

  const getScoreBadge = (score: number) => {
    if (score >= 70) return { label: "Strong", bg: "bg-emerald-500/15", text: "text-emerald-400", border: "border-emerald-500/30" };
    if (score >= 40) return { label: "Moderate", bg: "bg-amber-500/15", text: "text-amber-400", border: "border-amber-500/30" };
    return { label: "Weak", bg: "bg-rose-500/15", text: "text-rose-400", border: "border-rose-500/30" };
  };

  return (
    <div
      className="rounded-xl border border-border bg-surface p-6 flex flex-col gap-6 shadow-sm"
      data-testid="indi-radar-scorecard"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/60 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 rounded-full bg-accent animate-pulse" />
            <h3 className="text-base font-bold text-text-primary tracking-tight">
              IndiRadar™ 5-Pillar Scorecard
            </h3>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            Holistic quantitative radar evaluating fundamental quality, valuation, balance sheet health, and momentum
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
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        {/* Visual Polar Radar Chart */}
        <div className="md:col-span-6 flex flex-col items-center justify-center relative">
          <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="overflow-visible">
            <defs>
              <radialGradient id="radarGradient" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgb(var(--color-gain))" stopOpacity="0.55" />
                <stop offset="60%" stopColor="rgb(var(--color-accent))" stopOpacity="0.35" />
                <stop offset="100%" stopColor="rgb(var(--color-accent-muted))" stopOpacity="0.15" />
              </radialGradient>
              <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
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
                  stroke="rgba(255, 255, 255, 0.08)"
                  strokeWidth={ringIdx === rings.length - 1 ? "1.5" : "1"}
                  strokeDasharray={ringIdx < rings.length - 1 ? "3 3" : undefined}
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
                  stroke="rgba(255, 255, 255, 0.12)"
                  strokeWidth="1"
                />
              );
            })}

            {/* Filled Polygon */}
            <polygon
              points={polygonPoints}
              fill="url(#radarGradient)"
              stroke="rgb(var(--color-gain))"
              strokeWidth="2.5"
              filter="url(#glow)"
              className="transition-all duration-300 ease-out"
            />

            {/* Vertices and Labels */}
            {pillars.map((p, i) => {
              const { x, y } = getCoordinates(i, Math.max(0.12, p.score / 100));
              const labelCoord = getCoordinates(i, 1.25);
              const isHovered = hoveredPillar?.key === p.key;

              return (
                <g key={p.key} className="cursor-pointer" onMouseEnter={() => setHoveredPillar(p)} onMouseLeave={() => setHoveredPillar(null)}>
                  {/* Vertex Dot */}
                  <circle
                    cx={x}
                    cy={y}
                    r={isHovered ? 6 : 4}
                    fill={p.color}
                    stroke="rgb(var(--color-base))"
                    strokeWidth="1.5"
                    className="transition-all duration-200"
                  />

                  {/* Outer Label */}
                  <text
                    x={labelCoord.x}
                    y={labelCoord.y}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className={`text-[10px] font-semibold transition-all duration-200 ${
                      isHovered ? "fill-white font-bold" : "fill-text-secondary"
                    }`}
                  >
                    {p.name}
                  </text>
                  <text
                    x={labelCoord.x}
                    y={labelCoord.y + 11}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className={`text-[9px] font-mono font-bold ${
                      p.score >= 70 ? "fill-emerald-400" : p.score >= 40 ? "fill-amber-400" : "fill-rose-400"
                    }`}
                  >
                    {p.score}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Pillar Breakdown Cards */}
        <div className="md:col-span-6 flex flex-col gap-2.5">
          {pillars.map((p) => {
            const badge = getScoreBadge(p.score);
            const isHovered = hoveredPillar?.key === p.key;

            return (
              <div
                key={p.key}
                onMouseEnter={() => setHoveredPillar(p)}
                onMouseLeave={() => setHoveredPillar(null)}
                className={`p-2.5 rounded-lg border transition-all duration-200 flex flex-col gap-1.5 cursor-pointer ${
                  isHovered
                    ? "bg-surface-elevated border-accent/40 shadow-sm"
                    : "bg-surface-muted/40 border-border/50 hover:bg-surface-muted/80"
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: p.color }} />
                    <span className="font-semibold text-text-primary">{p.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${badge.bg} ${badge.text} ${badge.border}`}>
                      {badge.label}
                    </span>
                    <span className="font-mono font-bold text-text-primary">{p.score}/100</span>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="h-1.5 w-full bg-border/40 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500 ease-out"
                    style={{
                      width: `${p.score}%`,
                      backgroundColor: p.color,
                    }}
                  />
                </div>

                <p className="text-[11px] text-text-secondary leading-tight line-clamp-1">{p.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
