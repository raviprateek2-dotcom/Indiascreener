"use client";

import React, { useState } from "react";
import { Target } from "lucide-react";
import type { SectorItem } from "@/lib/types";

interface SectorRrgChartProps {
  sectors: SectorItem[];
}

export function SectorRrgChart({ sectors }: SectorRrgChartProps) {
  const [hoveredSector, setHoveredSector] = useState<SectorItem | null>(null);

  // SVG dimensions
  const width = 600;
  const height = 400;
  const padding = 45;

  // Find min and max for RS-Ratio and RS-Momentum to scale axes
  const ratios = sectors.map((s) => s.rs_ratio ?? 100);
  const momentums = sectors.map((s) => s.rs_momentum ?? 100);

  const minRatio = Math.min(94, Math.floor(Math.min(...ratios) - 2));
  const maxRatio = Math.max(106, Math.ceil(Math.max(...ratios) + 2));
  const minMom = Math.min(94, Math.floor(Math.min(...momentums) - 2));
  const maxMom = Math.max(106, Math.ceil(Math.max(...momentums) + 2));

  // Scale functions
  const scaleX = (val: number) => {
    return padding + ((val - minRatio) / (maxRatio - minRatio)) * (width - 2 * padding);
  };

  const scaleY = (val: number) => {
    // Invert Y so higher momentum is at top
    return height - padding - ((val - minMom) / (maxMom - minMom)) * (height - 2 * padding);
  };

  const centerX = scaleX(100);
  const centerY = scaleY(100);

  const getQuadrantColor = (quadrant?: string) => {
    switch (quadrant) {
      case "Leading":
        return { bg: "bg-gain/10", border: "border-gain/30", text: "text-gain", dot: "rgb(var(--color-gain))" };
      case "Weakening":
        return { bg: "bg-accent/10", border: "border-accent/30", text: "text-accent", dot: "rgb(var(--color-accent-muted))" };
      case "Lagging":
        return { bg: "bg-loss/10", border: "border-loss/30", text: "text-loss", dot: "rgb(var(--color-loss))" };
      case "Improving":
        return { bg: "bg-blue-500/10", border: "border-blue-500/30", text: "text-blue-400", dot: "rgb(var(--color-accent))" };
      default:
        return { bg: "bg-surface-muted", border: "border-border", text: "text-text-secondary", dot: "rgb(var(--color-text-secondary))" };
    }
  };

  return (
    <div
      className="rounded-xl border border-border bg-surface p-5 flex flex-col gap-4 shadow-sm"
      data-testid="sector-rrg-chart"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 rounded-full bg-accent animate-pulse" />
            <h3 className="text-base font-bold text-text-primary tracking-tight">
              Relative Rotation Graph™ (RRG) Sector Momentum
            </h3>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            4-Quadrant Sector Leadership & Momentum Trajectory vs NIFTY 500 Benchmark
          </p>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-2 text-[11px] font-semibold">
          <span className="flex items-center gap-1 text-gain">
            <span className="h-2 w-2 rounded-full bg-gain" /> Leading
          </span>
          <span className="flex items-center gap-1 text-accent">
            <span className="h-2 w-2 rounded-full bg-accent" /> Weakening
          </span>
          <span className="flex items-center gap-1 text-loss">
            <span className="h-2 w-2 rounded-full bg-loss" /> Lagging
          </span>
          <span className="flex items-center gap-1 text-blue-400">
            <span className="h-2 w-2 rounded-full bg-blue-500" /> Improving
          </span>
        </div>
      </div>

      {/* SVG Canvas & Info Box */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-8 flex justify-center overflow-x-auto">
          <svg width={width} height={height} className="overflow-visible select-none max-w-full">
            {/* Quadrant Background Tints */}
            {/* 1. Leading: Top-Right */}
            <rect
              x={centerX}
              y={padding}
              width={width - padding - centerX}
              height={centerY - padding}
              fill="rgb(var(--color-gain))"
              fillOpacity="0.04"
            />
            {/* 2. Improving: Top-Left */}
            <rect
              x={padding}
              y={padding}
              width={centerX - padding}
              height={centerY - padding}
              fill="rgb(var(--color-accent))"
              fillOpacity="0.04"
            />
            {/* 3. Lagging: Bottom-Left */}
            <rect
              x={padding}
              y={centerY}
              width={centerX - padding}
              height={height - padding - centerY}
              fill="rgb(var(--color-loss))"
              fillOpacity="0.04"
            />
            {/* 4. Weakening: Bottom-Right */}
            <rect
              x={centerX}
              y={centerY}
              width={width - padding - centerX}
              height={height - padding - centerY}
              fill="rgb(var(--color-accent-muted))"
              fillOpacity="0.04"
            />

            {/* Benchmark Center Crosshairs (100, 100) */}
            <line
              x1={padding}
              y1={centerY}
              x2={width - padding}
              y2={centerY}
              stroke="rgba(255, 255, 255, 0.2)"
              strokeWidth="1.5"
            />
            <line
              x1={centerX}
              y1={padding}
              x2={centerX}
              y2={height - padding}
              stroke="rgba(255, 255, 255, 0.2)"
              strokeWidth="1.5"
            />

            {/* Benchmark Center Point */}
            <circle cx={centerX} cy={centerY} r={4} fill="rgb(var(--color-text-secondary))" />
            <text
              x={centerX + 6}
              y={centerY - 6}
              className="text-[10px] font-bold fill-text-secondary"
            >
              NIFTY 500 (100, 100)
            </text>

            {/* Quadrant Watermark Labels */}
            <text x={width - padding - 10} y={padding + 20} textAnchor="end" className="text-xs font-black fill-gain/20 uppercase tracking-widest">
              Leading (RS &gt; 100, Mom &gt; 100)
            </text>
            <text x={padding + 10} y={padding + 20} textAnchor="start" className="text-xs font-black fill-info/20 uppercase tracking-widest">
              Improving (RS &lt; 100, Mom &gt; 100)
            </text>
            <text x={padding + 10} y={height - padding - 10} textAnchor="start" className="text-xs font-black fill-loss/20 uppercase tracking-widest">
              Lagging (RS &lt; 100, Mom &lt; 100)
            </text>
            <text x={width - padding - 10} y={height - padding - 10} textAnchor="end" className="text-xs font-black fill-accent/20 uppercase tracking-widest">
              Weakening (RS &gt; 100, Mom &lt; 100)
            </text>

            {/* Axes Labels */}
            <text x={width / 2} y={height - 10} textAnchor="middle" className="text-[11px] font-semibold fill-text-secondary">
              RS-Ratio (Relative Strength vs NIFTY 500) →
            </text>
            <text
              x={-height / 2}
              y={14}
              transform="rotate(-90)"
              textAnchor="middle"
              className="text-[11px] font-semibold fill-text-secondary"
            >
              RS-Momentum (Momentum Rate) →
            </text>

            {/* Sector Scatter Points */}
            {sectors.map((s) => {
              const x = scaleX(s.rs_ratio ?? 100);
              const y = scaleY(s.rs_momentum ?? 100);
              const isHovered = hoveredSector?.index_code === s.index_code;
              const color = getQuadrantColor(s.quadrant);

              return (
                <g
                  key={s.index_code}
                  className="cursor-pointer transition-all duration-200"
                  onMouseEnter={() => setHoveredSector(s)}
                  onMouseLeave={() => setHoveredSector(null)}
                >
                  {/* Outer Glow Halo on Hover */}
                  {isHovered && (
                    <circle cx={x} cy={y} r={14} fill={color.dot} fillOpacity="0.25" className="animate-pulse" />
                  )}

                  {/* Scatter Dot */}
                  <circle
                    cx={x}
                    cy={y}
                    r={isHovered ? 7 : 5}
                    fill={color.dot}
                    stroke="rgb(var(--color-base))"
                    strokeWidth={isHovered ? 2 : 1}
                  />

                  {/* Label Text */}
                  <text
                    x={x + 8}
                    y={y + 3}
                    className={`text-[10px] font-semibold transition-all duration-200 ${
                      isHovered ? "fill-white font-bold text-xs" : "fill-text-secondary"
                    }`}
                  >
                    {s.sector_name.split(" ")[0]}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Selected / Hovered Sector Detail Card */}
        <div className="lg:col-span-4 flex flex-col gap-3">
          {hoveredSector ? (
            <div className="p-4 rounded-xl border border-border bg-surface-elevated flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-text-primary text-sm">{hoveredSector.sector_name}</h4>
                  <span className="text-[11px] text-text-secondary">{hoveredSector.index_name}</span>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                    getQuadrantColor(hoveredSector.quadrant).bg
                  } ${getQuadrantColor(hoveredSector.quadrant).text} ${getQuadrantColor(hoveredSector.quadrant).border}`}
                >
                  {hoveredSector.quadrant}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2 rounded bg-surface-muted/50 border border-border/40">
                  <span className="text-text-secondary text-[10px] uppercase block">RS-Ratio</span>
                  <span className="font-mono font-bold text-text-primary">{hoveredSector.rs_ratio ?? 100}</span>
                </div>
                <div className="p-2 rounded bg-surface-muted/50 border border-border/40">
                  <span className="text-text-secondary text-[10px] uppercase block">RS-Momentum</span>
                  <span className="font-mono font-bold text-text-primary">{hoveredSector.rs_momentum ?? 100}</span>
                </div>
                <div className="p-2 rounded bg-surface-muted/50 border border-border/40">
                  <span className="text-text-secondary text-[10px] uppercase block">1Y Alpha</span>
                  <span
                    className={`font-mono font-bold ${
                      hoveredSector.alpha_1y >= 0 ? "text-gain" : "text-loss"
                    }`}
                  >
                    {hoveredSector.alpha_1y >= 0 ? `+${hoveredSector.alpha_1y}%` : `${hoveredSector.alpha_1y}%`}
                  </span>
                </div>
                <div className="p-2 rounded bg-surface-muted/50 border border-border/40">
                  <span className="text-text-secondary text-[10px] uppercase block">Median P/E</span>
                  <span className="font-mono font-bold text-text-primary">{hoveredSector.median_pe}x</span>
                </div>
              </div>

              {hoveredSector.leaders.length > 0 && (
                <div className="text-[11px]">
                  <span className="text-text-secondary font-semibold block mb-1">Top Gainers:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {hoveredSector.leaders.map((l) => (
                      <span key={l.symbol} className="px-2 py-0.5 rounded bg-surface border border-border text-text-primary font-mono text-[10px]">
                        {l.symbol} ({l.change_pct !== null && l.change_pct >= 0 ? `+${l.change_pct}%` : `${l.change_pct}%`})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="p-4 rounded-xl border border-dashed border-border bg-surface-muted/30 flex flex-col items-center justify-center text-center gap-2 min-h-[180px]">
              <Target className="w-8 h-8 text-text-secondary" />
              <p className="text-xs text-text-secondary font-medium">
                Hover over any sector dot in the graph to inspect its relative strength, momentum trajectory, and constituent leaders.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
