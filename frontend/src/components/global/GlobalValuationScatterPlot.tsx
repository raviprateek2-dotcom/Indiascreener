"use client";

import React, { useState } from "react";
import { GLOBAL_COUNTRIES } from "@/lib/globalMarketsData";
import { GlobalCountryMarket } from "@/lib/globalMarketsTypes";
import { BarChart2, Sparkles } from "lucide-react";

export const GlobalValuationScatterPlot: React.FC = () => {
  const [hoveredCountry, setHoveredCountry] = useState<GlobalCountryMarket | null>(
    GLOBAL_COUNTRIES.find((c) => c.iso2 === "IN") || null
  );

  // Focus on top 24 sovereign economies for crisp visual clarity
  const scatterCountries = GLOBAL_COUNTRIES.slice(0, 24);

  // Coordinate scales for SVG (viewBox: 0 0 780 430):
  // Growth range: -1% to +8.5% (mapped to X: 60 to 740)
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
    return 9;
  };

  return (
    <div
      data-testid="global-valuation-scatter-plot"
      className="rounded-2xl border border-surface-border bg-surface-bg-card p-6 md:p-8 shadow-xl space-y-6"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-surface-border pb-5">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-primary mb-1">
            <BarChart2 className="h-3.5 w-3.5" />
            <span>2D Sovereign Analytical Matrix</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-surface-text-primary">
            Sovereign Valuation vs GDP Growth 2D Scatter Chart
          </h2>
          <p className="text-sm text-surface-text-secondary mt-1 max-w-2xl leading-relaxed">
            Mapping forward P/E multiples against underlying real economic growth rates across 24 benchmark world economies.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-3 py-1.5 rounded-xl text-xs font-bold bg-brand-primary/15 text-brand-primary border border-brand-primary/30 flex items-center gap-1.5 shadow-sm">
            <Sparkles className="h-3.5 w-3.5" />
            <span>India: 7.2% Growth @ 19.8x P/E (Moat Compounder)</span>
          </span>
        </div>
      </div>

      {/* 2D Interactive SVG Scatter Matrix */}
      <div className="relative w-full overflow-x-auto rounded-xl border border-surface-border bg-surface-bg-subtle/50 p-4">
        <div className="min-w-[680px]">
          <svg viewBox="0 0 780 430" className="w-full h-auto select-none">
            <defs>
              <radialGradient id="india-sweet-spot-halo" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgb(245 158 11)" stopOpacity="0.45" />
                <stop offset="100%" stopColor="rgb(245 158 11)" stopOpacity="0.0" />
              </radialGradient>
            </defs>

            {/* Background Grid & Illuminated Quadrant Regions */}
            {/* Top-Left: Vulnerable (Low Growth / High Multiple) */}
            <rect x="60" y="50" width="340" height="165" fill="rgba(245, 158, 11, 0.07)" stroke="rgba(245, 158, 11, 0.15)" strokeWidth="1" rx="4" />
            {/* Top-Right: Premium Growth Multiples */}
            <rect x="400" y="50" width="340" height="165" fill="rgba(56, 189, 248, 0.07)" stroke="rgba(56, 189, 248, 0.15)" strokeWidth="1" rx="4" />
            {/* Bottom-Left: Value / Slow Growth */}
            <rect x="60" y="215" width="340" height="165" fill="rgba(248, 113, 113, 0.07)" stroke="rgba(248, 113, 113, 0.15)" strokeWidth="1" rx="4" />
            {/* Bottom-Right: Sweet Spot (High Growth / Attractive Valuation) */}
            <rect x="400" y="215" width="340" height="165" fill="rgba(52, 211, 153, 0.08)" stroke="rgba(52, 211, 153, 0.2)" strokeWidth="1" rx="4" />

            {/* Quadrant Descriptive Watermarks */}
            <text x="570" y="340" className="text-[11px] font-extrabold fill-gain uppercase">
              ★ Sweet Spot: High Growth / Attractive Valuation
            </text>
            <text x="570" y="85" className="text-[11px] font-extrabold fill-info uppercase">
              Premium Growth Multiples (Mega-Cap Tech)
            </text>
            <text x="80" y="85" className="text-[11px] font-extrabold fill-warning uppercase">
              Vulnerable: Low Growth / High Multiple
            </text>
            <text x="80" y="340" className="text-[11px] font-extrabold fill-loss uppercase">
              Value / Cyclical Slow Growth
            </text>

            {/* Grid Crosshairs */}
            <line x1="60" y1="215" x2="740" y2="215" stroke="rgb(48 54 61)" strokeWidth="1.5" strokeDasharray="4 4" />
            <line x1="400" y1="50" x2="400" y2="380" stroke="rgb(48 54 61)" strokeWidth="1.5" strokeDasharray="4 4" />

            {/* Coordinate Axes */}
            <line x1="60" y1="380" x2="740" y2="380" stroke="rgb(48 54 61)" strokeWidth="2" />
            <line x1="60" y1="50" x2="60" y2="380" stroke="rgb(48 54 61)" strokeWidth="2" />

            {/* Axis Ticks & Labels */}
            {/* X-Axis: Real GDP Growth */}
            {[-1, 1, 3, 5, 7].map((val) => (
              <g key={`x-${val}`}>
                <line x1={getX(val)} y1="380" x2={getX(val)} y2="386" stroke="rgb(48 54 61)" strokeWidth="1.5" />
                <text x={getX(val)} y="402" textAnchor="middle" className="text-[10px] font-bold fill-surface-text-muted">
                  {val > 0 ? `+${val}%` : `${val}%`}
                </text>
              </g>
            ))}

            {/* Y-Axis: Forward P/E */}
            {[8, 12, 16, 20, 24].map((val) => (
              <g key={`y-${val}`}>
                <line x1="54" y1={getY(val)} x2="60" y2={getY(val)} stroke="rgb(48 54 61)" strokeWidth="1.5" />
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

            {/* India Pulsing Halo */}
            <circle cx={getX(7.2)} cy={getY(19.8)} r="32" fill="url(#india-sweet-spot-halo)" className="animate-pulse" />

            {/* Plotted Sovereign Bubbles */}
            {scatterCountries.map((c) => {
              const x = getX(c.realGdpGrowthPct);
              const y = getY(c.forwardPe);
              const r = getRadius(c.marketCapUsdBillions);
              const isIndia = c.iso2 === "IN";
              const isSelected = hoveredCountry?.iso2 === c.iso2;

              let bubbleColor = "rgb(139 148 158)";
              if (isIndia) bubbleColor = "rgb(245 158 11)"; // Warm Gold
              else if (c.iso2 === "US") bubbleColor = "rgb(56 189 248)"; // Cyan
              else if (c.realGdpGrowthPct >= 5.0) bubbleColor = "rgb(52 211 153)"; // Emerald
              else if (c.forwardPe < 12.0) bubbleColor = "rgb(248 113 113)"; // Loss / Value

              return (
                <g
                  key={c.iso2}
                  className="cursor-pointer transition-all"
                  onMouseEnter={() => setHoveredCountry(c)}
                  onClick={() => setHoveredCountry(c)}
                >
                  {/* Selection Ring */}
                  {isSelected && (
                    <circle
                      cx={x}
                      cy={y}
                      r={r + 5}
                      fill="none"
                      stroke="rgb(255 255 255)"
                      strokeWidth="2"
                      className="animate-pulse"
                    />
                  )}

                  {/* Bubble */}
                  <circle
                    cx={x}
                    cy={y}
                    r={r}
                    fill={bubbleColor}
                    stroke={isSelected ? "rgb(255 255 255)" : "rgb(13 17 23)"}
                    strokeWidth="2"
                    opacity={isSelected ? 1.0 : 0.85}
                  />

                  {/* Flag / Label */}
                  <text
                    x={x}
                    y={y + 3.5}
                    textAnchor="middle"
                    className="text-[9px] font-extrabold fill-black select-none pointer-events-none"
                  >
                    {c.iso2}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Hover / Selected Country Dossier Card */}
        {hoveredCountry && (
          <div className="mt-4 p-4 rounded-xl border border-brand-primary/40 bg-surface-bg-card flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
            <div className="flex items-center gap-3">
              <span className="text-3xl leading-none">{hoveredCountry.flagEmoji}</span>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-base font-extrabold text-surface-text-primary">
                    {hoveredCountry.name} ({hoveredCountry.iso2})
                  </h4>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-surface-bg-subtle text-surface-text-secondary border border-surface-border">
                    {hoveredCountry.classification}
                  </span>
                </div>
                <div className="text-xs text-surface-text-muted mt-0.5">
                  Benchmark: <strong className="text-surface-text-primary">{hoveredCountry.primaryIndex}</strong> • Market Cap: ${(hoveredCountry.marketCapUsdBillions / 1000).toFixed(2)}T
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-right">
              <div>
                <div className="text-[10px] text-surface-text-muted uppercase font-bold">Forward P/E</div>
                <div className="text-base font-extrabold text-surface-text-primary font-mono">
                  {hoveredCountry.forwardPe.toFixed(1)}x
                </div>
              </div>
              <div>
                <div className="text-[10px] text-surface-text-muted uppercase font-bold">Real GDP Growth</div>
                <div className="text-base font-extrabold text-gain font-mono">
                  +{hoveredCountry.realGdpGrowthPct.toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-[10px] text-surface-text-muted uppercase font-bold">10Y Yield</div>
                <div className="text-base font-extrabold text-surface-text-primary font-mono">
                  {hoveredCountry.sovereign10YYieldPct > 0 ? `${hoveredCountry.sovereign10YYieldPct.toFixed(2)}%` : "N/A"}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
