"use client";

import { useMemo } from "react";
import type { CompareRow } from "@/lib/types";

interface CompareRadarChartProps {
  companies: CompareRow[];
}

interface RadarPillar {
  key: string;
  label: string;
  angle: number; // in radians
}

const PILLARS: RadarPillar[] = [
  { key: "valuation", label: "Valuation Attractiveness", angle: (0 * 2 * Math.PI) / 5 - Math.PI / 2 },
  { key: "growth", label: "Capital Efficiency", angle: (1 * 2 * Math.PI) / 5 - Math.PI / 2 },
  { key: "profitability", label: "Profitability & ROCE", angle: (2 * 2 * Math.PI) / 5 - Math.PI / 2 },
  { key: "solvency", label: "Balance Sheet Health", angle: (3 * 2 * Math.PI) / 5 - Math.PI / 2 },
  { key: "momentum", label: "Book Value Support", angle: (4 * 2 * Math.PI) / 5 - Math.PI / 2 },
];

const COMPANY_COLORS = [
  { stroke: "rgb(var(--color-gain))", fill: "rgba(var(--color-gain), 0.2)", badge: "bg-gain" },
  { stroke: "rgb(var(--color-accent))", fill: "rgba(var(--color-accent), 0.2)", badge: "bg-accent" },
  { stroke: "rgb(var(--color-warning))", fill: "rgba(var(--color-warning), 0.2)", badge: "bg-warning" },
  { stroke: "rgb(var(--color-accent-muted))", fill: "rgba(var(--color-accent-muted), 0.2)", badge: "bg-accent-muted" },
];

export function CompareRadarChart({ companies }: CompareRadarChartProps) {
  const radarData = useMemo(() => {
    return companies.map((c) => {
      // 1. Valuation: Lower PE is better (e.g. PE 15 = 90, PE 60 = 20)
      const pe = typeof c.pe === "number" ? c.pe : 35;
      const valScore = Math.min(100, Math.max(10, 100 - (pe / 60) * 80));

      // 2. Capital Efficiency: ROCE
      const roce = typeof c.roce === "number" ? c.roce : 18;
      const capScore = Math.min(100, Math.max(10, roce * 2.2));

      // 3. Profitability: ROE & ROCE combined
      const roe = typeof c.roe === "number" ? c.roe : 15;
      const profScore = Math.min(100, Math.max(10, ((roce + roe) / 2) * 2.2));

      // 4. Solvency: D/E < 0.2 = 95, D/E > 2.0 = 15
      const de = typeof c.debt_to_equity === "number" ? c.debt_to_equity : 0.5;
      const solvScore = Math.min(100, Math.max(10, 100 - de * 40));

      // 5. Book Value Support: Price to Book (P/B < 3 = high score)
      const ptb = typeof c.ptb === "number" ? c.ptb : 4.0;
      const ptbScore = Math.min(100, Math.max(15, 100 - (ptb / 15) * 70));

      return {
        symbol: c.symbol,
        name: c.name,
        scores: {
          valuation: Math.round(valScore),
          growth: Math.round(capScore),
          profitability: Math.round(profScore),
          solvency: Math.round(solvScore),
          momentum: Math.round(ptbScore),
        },
      };
    });
  }, [companies]);

  const size = 380;
  const center = size / 2;
  const radius = 130;

  // Helper to calculate SVG coordinate for a score on a pillar
  const getCoord = (angle: number, score: number) => {
    const r = (score / 100) * radius;
    const x = center + r * Math.cos(angle);
    const y = center + r * Math.sin(angle);
    return { x, y };
  };

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-3">
        <div className="flex items-center gap-2">
          <span className="font-display text-base font-semibold text-text-primary">
            🕸️ 5-Pillar Comparative Fundamental Radar
          </span>
          <span className="rounded bg-accent/10 px-2 py-0.5 text-xs text-accent font-mono">
            Normalized 0–100
          </span>
        </div>
        {/* Legend */}
        <div className="flex flex-wrap items-center gap-3">
          {companies.map((c, i) => {
            const color = COMPANY_COLORS[i % COMPANY_COLORS.length];
            return (
              <div key={c.symbol} className="flex items-center gap-1.5 text-xs">
                <span className={`w-3 h-3 rounded-full ${color.badge}`}></span>
                <span className="font-mono font-bold text-text-primary">{c.symbol}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        {/* Radar SVG */}
        <div className="md:col-span-6 flex justify-center py-2">
          <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-[340px] h-auto select-none overflow-visible">
            {/* Concentric rings */}
            {[20, 40, 60, 80, 100].map((ring) => {
              const r = (ring / 100) * radius;
              const points = PILLARS.map((p) => {
                const x = center + r * Math.cos(p.angle);
                const y = center + r * Math.sin(p.angle);
                return `${x},${y}`;
              }).join(" ");
              return (
                <polygon
                  key={`ring-${ring}`}
                  points={points}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1"
                  className="stroke-border/50"
                />
              );
            })}

            {/* Axis spokes & labels */}
            {PILLARS.map((p) => {
              const edge = getCoord(p.angle, 100);
              const labelCoord = getCoord(p.angle, 122);
              return (
                <g key={p.key}>
                  <line
                    x1={center}
                    y1={center}
                    x2={edge.x}
                    y2={edge.y}
                    stroke="currentColor"
                    strokeWidth="1"
                    className="stroke-border/60"
                  />
                  <text
                    x={labelCoord.x}
                    y={labelCoord.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    className="fill-text-secondary font-mono text-[9.5px] font-semibold"
                  >
                    {p.label}
                  </text>
                </g>
              );
            })}

            {/* Company Polygons */}
            {radarData.map((item, i) => {
              const color = COMPANY_COLORS[i % COMPANY_COLORS.length];
              const points = PILLARS.map((p) => {
                const score = item.scores[p.key as keyof typeof item.scores];
                const coord = getCoord(p.angle, score);
                return `${coord.x},${coord.y}`;
              }).join(" ");

              return (
                <g key={item.symbol}>
                  <polygon
                    points={points}
                    fill={color.fill}
                    stroke={color.stroke}
                    strokeWidth="2.5"
                    className="transition-all duration-500 ease-out"
                  />
                  {PILLARS.map((p) => {
                    const score = item.scores[p.key as keyof typeof item.scores];
                    const coord = getCoord(p.angle, score);
                    return (
                      <circle
                        key={`${item.symbol}-${p.key}`}
                        cx={coord.x}
                        cy={coord.y}
                        r="3.5"
                        fill={color.stroke}
                        stroke="currentColor"
                        strokeWidth="1"
                        className="text-surface"
                      />
                    );
                  })}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Breakdown Score Cards */}
        <div className="md:col-span-6 flex flex-col gap-2.5">
          {radarData.map((item, i) => {
            const color = COMPANY_COLORS[i % COMPANY_COLORS.length];
            return (
              <div
                key={item.symbol}
                className="rounded-lg border border-border/60 bg-elevated/30 p-3 flex flex-col gap-2 text-xs"
              >
                <div className="flex items-center justify-between border-b border-border/40 pb-1.5">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${color.badge}`}></span>
                    <span className="font-mono font-bold text-text-primary">{item.symbol}</span>
                    <span className="text-text-secondary text-[11px] line-clamp-1">{item.name}</span>
                  </div>
                </div>

                <div className="grid grid-cols-5 gap-1 text-center font-mono">
                  <div className="flex flex-col">
                    <span className="text-text-secondary text-[10px]">Val</span>
                    <span className="font-bold text-text-primary">{item.scores.valuation}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-text-secondary text-[10px]">Cap</span>
                    <span className="font-bold text-text-primary">{item.scores.growth}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-text-secondary text-[10px]">Prf</span>
                    <span className="font-bold text-gain">{item.scores.profitability}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-text-secondary text-[10px]">Solv</span>
                    <span className="font-bold text-text-primary">{item.scores.solvency}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-text-secondary text-[10px]">P/B</span>
                    <span className="font-bold text-text-primary">{item.scores.momentum}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
