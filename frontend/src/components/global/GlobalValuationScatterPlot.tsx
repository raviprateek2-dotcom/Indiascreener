"use client";

import React, { useState } from "react";
import { GLOBAL_COUNTRIES } from "@/lib/globalMarketsData";
import { GlobalCountryMarket } from "@/lib/globalMarketsTypes";
import { BarChart2 } from "lucide-react";

export const GlobalValuationScatterPlot: React.FC = () => {
  const [hoveredCountry, setHoveredCountry] = useState<GlobalCountryMarket | null>(null);

  // Focus on top 24 sovereign economies for crisp visual clarity
  const scatterCountries = GLOBAL_COUNTRIES.slice(0, 24);

  // Coordinate scales for SVG:
  // Growth range: -1% to +8% (mapped to X: 60 to 740)
  // Forward PE range: 6x to 26x (mapped to Y: 380 to 50)
  const minGrowth = -1;
  const maxGrowth = 8.5;
  const minPe = 6;
  const maxPe = 26;

  const getX = (growth: number) => {
    const clamped = Math.max(minGrowth, Math.min(maxGrowth, growth));
    return 60 + ((clamped - minGrowth) / (maxGrowth - minGrowth)) * 680;
  };

  const getY = (pe: number) => {
    const clamped = Math.max(minPe, Math.min(maxPe, pe));
    return 380 - ((clamped - minPe) / (maxPe - minPe)) * 330;
  };

  const getRadius = (cap: number) => {
    if (cap > 20000) return 22; // US
    if (cap > 5000) return 16;  // China, Japan, India
    if (cap > 2000) return 12;  // UK, France, Germany, Canada
    return 8;
  };

  return (
    <div className="rounded-2xl border border-surface-border/80 bg-surface-bg-card p-6 md:p-8 shadow-sm space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-surface-border/60 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-primary mb-1">
            <BarChart2 className="h-3.5 w-3.5" />
            <span>2D Sovereign Analytical Matrix</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-surface-text-primary">
            Sovereign Valuation vs GDP Growth 2D Scatter Chart
          </h2>
          <p className="text-sm text-surface-text-secondary mt-1">
            Mapping forward P/E multiples against underlying real GDP growth rates across 24 benchmark world economies.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-lg text-xs font-bold bg-brand-primary/10 text-brand-primary border border-brand-primary/20">
            India: 7.2% Growth @ 19.8x P/E (Sweet Spot)
          </span>
        </div>
      </div>

      {/* 2D Interactive SVG Scatter Matrix */}
      <div className="relative w-full overflow-x-auto">
        <div className="min-w-[680px]">
          <svg viewBox="0 0 780 430" className="w-full h-auto select-none">
            {/* Background Grid & Quadrant Regions */}
            <rect x="60" y="50" width="340" height="165" className="fill-warning/[0.03]" />
            <rect x="400" y="50" width="340" height="165" className="fill-accent/[0.03]" />
            <rect x="60" y="215" width="340" height="165" className="fill-loss/[0.03]" />
            <rect x="400" y="215" width="340" height="165" className="fill-gain/[0.04]" />

            {/* Quadrant Watermarks */}
            <text x="570" y="340" className="text-[11px] font-extrabold fill-gain/50 uppercase">
              ★ Sweet Spot: High Growth / Attractive Valuation
            </text>
            <text x="570" y="90" className="text-[11px] font-extrabold fill-accent/50 uppercase">
              Premium Growth Multiples
            </text>
            <text x="80" y="90" className="text-[11px] font-extrabold fill-warning/50 uppercase">
              Vulnerable: Low Growth / High Multiple
            </text>
            <text x="80" y="340" className="text-[11px] font-extrabold fill-loss/40 uppercase">
              Value / Slow Growth
            </text>

            {/* Grid Crosshairs */}
            <line x1="60" y1="215" x2="740" y2="215" className="stroke-surface-border stroke-1 stroke-dasharray-4" />
            <line x1="400" y1="50" x2="400" y2="380" className="stroke-surface-border stroke-1 stroke-dasharray-4" />

            {/* Coordinate Axes */}
            <line x1="60" y1="380" x2="740" y2="380" className="stroke-surface-border stroke-2" />
            <line x1="60" y1="50" x2="60" y2="380" className="stroke-surface-border stroke-2" />

            {/* Axis Ticks & Labels */}
            {/* X-Axis: Real GDP Growth */}
            {[-1, 1, 3, 5, 7].map((val) => (
              <g key={`x-${val}`}>
                <line x1={getX(val)} y1="380" x2={getX(val)} y2="386" className="stroke-surface-border stroke-1" />
                <text x={getX(val)} y="402" textAnchor="middle" className="text-[10px] font-bold fill-surface-text-muted">
                  {val > 0 ? `+${val}%` : `${val}%`}
                </text>
              </g>
            ))}

            {/* Y-Axis: Forward P/E */}
            {[8, 12, 16, 20, 24].map((val) => (
              <g key={`y-${val}`}>
                <line x1="54" y1={getY(val)} x2="60" y2={getY(val)} className="stroke-surface-border stroke-1" />
                <text x="48" y={getY(val) + 3} textAnchor="end" className="text-[10px] font-bold fill-surface-text-muted">
                  {val}x
                </text>
              </g>
            ))}

            {/* Axis Titles */}
            <text x="400" y="422" textAnchor="middle" className="text-[11px] font-bold fill-surface-text-secondary uppercase">
              Real GDP Growth Rate YoY (%) →
            </text>
            <text x="20" y="215" textAnchor="middle" transform="rotate(-90, 20, 215)" className="text-[11px] font-bold fill-surface-text-secondary uppercase">
              Forward P/E Multiple (x) →
            </text>

            {/* Country Bubble Nodes */}
            {scatterCountries.map((c) => {
              const cx = getX(c.realGdpGrowthPct);
              const cy = getY(c.forwardPe);
              const r = getRadius(c.marketCapUsdBillions);
              const isIndia = c.iso2 === "IN";
              const isHovered = hoveredCountry?.iso2 === c.iso2;

              return (
                <g
                  key={c.iso2}
                  className="cursor-pointer transition-transform"
                  onMouseEnter={() => setHoveredCountry(c)}
                  onMouseLeave={() => setHoveredCountry(null)}
                >
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isHovered ? r + 3 : r}
                    className={`transition-all ${
                      isIndia
                        ? "fill-brand-primary stroke-white stroke-2 shadow-lg"
                        : c.realGdpGrowthPct > 3 && c.forwardPe < 21
                        ? "fill-gain/80 stroke-white stroke-1"
                        : c.classification === "DEVELOPED"
                        ? "fill-accent/70 stroke-white stroke-1"
                        : "fill-surface-text-muted/60 stroke-white stroke-1"
                    }`}
                  />
                  <text
                    x={cx}
                    y={cy + 3}
                    textAnchor="middle"
                    className="text-[9px] font-extrabold fill-white pointer-events-none select-none"
                  >
                    {c.iso2}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Hover Inspection Card */}
      {hoveredCountry && (
        <div className="p-4 rounded-xl border border-brand-primary/50 bg-surface-bg-subtle/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in fade-in-50 duration-150">
          <div className="flex items-center gap-3">
            <span className="text-3xl">{hoveredCountry.flagEmoji}</span>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-bold text-surface-text-primary">{hoveredCountry.name}</h4>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-brand-primary text-white">
                  {hoveredCountry.classification}
                </span>
              </div>
              <div className="text-xs text-surface-text-muted mt-0.5">
                Market Cap: <strong>${(hoveredCountry.marketCapUsdBillions / 1000).toFixed(2)}T</strong> • Primary Index: <strong>{hoveredCountry.primaryIndex}</strong>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <div>
              <span className="text-surface-text-muted font-medium">Forward P/E:</span>
              <div className="font-extrabold text-surface-text-primary">{hoveredCountry.forwardPe.toFixed(1)}x</div>
            </div>
            <div>
              <span className="text-surface-text-muted font-medium">GDP Growth:</span>
              <div className="font-extrabold text-gain">+{hoveredCountry.realGdpGrowthPct.toFixed(1)}%</div>
            </div>
            <div>
              <span className="text-surface-text-muted font-medium">10Y Yield:</span>
              <div className="font-extrabold text-surface-text-primary">{hoveredCountry.sovereign10YYieldPct.toFixed(2)}%</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
