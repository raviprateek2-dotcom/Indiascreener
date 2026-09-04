"use client";

import React, { useState } from "react";
import { Scale } from "lucide-react";

interface YieldCurveData {
  country: string;
  iso2: string;
  flag: string;
  color: string;
  colorHex: string;
  tenors: {
    "3M": number;
    "2Y": number;
    "5Y": number;
    "10Y": number;
    "30Y": number;
  };
  spread10y2y: number; // in bps
  slopeStatus: "STEEP_HEALTHY" | "FLAT" | "INVERTED";
}

export const GlobalYieldSpreadVisualizer: React.FC = () => {
  const [activeCountry, setActiveCountry] = useState<string>("IN");

  // Real institutional sovereign yield curve term structure profiles
  const curves: YieldCurveData[] = [
    {
      country: "India (G-Sec)",
      iso2: "IN",
      flag: "🇮🇳",
      color: "text-brand-primary",
      colorHex: "rgb(245 158 11)",
      tenors: { "3M": 6.45, "2Y": 6.62, "5Y": 6.71, "10Y": 6.78, "30Y": 7.05 },
      spread10y2y: 16,
      slopeStatus: "STEEP_HEALTHY",
    },
    {
      country: "United States (Treasury)",
      iso2: "US",
      flag: "🇺🇸",
      color: "text-info",
      colorHex: "rgb(56 189 248)",
      tenors: { "3M": 4.45, "2Y": 4.18, "5Y": 4.12, "10Y": 4.25, "30Y": 4.52 },
      spread10y2y: 7,
      slopeStatus: "FLAT",
    },
    {
      country: "Germany (Bund)",
      iso2: "DE",
      flag: "🇩🇪",
      color: "text-accent",
      colorHex: "rgb(168 85 247)",
      tenors: { "3M": 2.85, "2Y": 2.15, "5Y": 2.22, "10Y": 2.38, "30Y": 2.65 },
      spread10y2y: 23,
      slopeStatus: "STEEP_HEALTHY",
    },
    {
      country: "Japan (JGB)",
      iso2: "JP",
      flag: "🇯🇵",
      color: "text-gain",
      colorHex: "rgb(52 211 153)",
      tenors: { "3M": 0.15, "2Y": 0.55, "5Y": 0.72, "10Y": 1.05, "30Y": 2.15 },
      spread10y2y: 50,
      slopeStatus: "STEEP_HEALTHY",
    },
  ];

  // Tenor coordinate positions on SVG (viewBox: 0 0 680 260)
  const tenorX = {
    "3M": 80,
    "2Y": 220,
    "5Y": 360,
    "10Y": 500,
    "30Y": 640,
  };

  // Yield Y-axis scale: 0.0% (Y: 220) to 8.0% (Y: 30)
  const scaleY = (yieldVal: number) => {
    const clamped = Math.max(0, Math.min(8.0, yieldVal));
    return 220 - (clamped / 8.0) * 190;
  };

  const selectedCurve = curves.find((c) => c.iso2 === activeCountry) || curves[0];

  return (
    <div
      data-testid="global-yield-spread-visualizer"
      className="rounded-2xl border border-surface-border bg-surface-bg-card p-6 md:p-8 shadow-xl space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-surface-border pb-5">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-primary mb-1">
            <Scale className="h-3.5 w-3.5" />
            <span>Sovereign Fixed Income Term Structure</span>
          </div>
          <h3 className="text-2xl font-bold tracking-tight text-surface-text-primary">
            Sovereign Yield Curve Slopes & Inversion Tracker (Spline Chart)
          </h3>
          <p className="text-sm text-surface-text-secondary mt-1 max-w-2xl leading-relaxed">
            Comparing full term structure slopes from 3-Month Treasury Bills to 30-Year Sovereign Bonds across India, US, Germany, and Japan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {curves.map((c) => (
            <button
              key={c.iso2}
              onClick={() => setActiveCountry(c.iso2)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeCountry === c.iso2
                  ? "bg-brand-primary text-black shadow-md ring-2 ring-brand-primary/40"
                  : "bg-surface-bg-subtle text-surface-text-secondary hover:text-surface-text-primary border border-surface-border"
              }`}
            >
              <span>{c.flag}</span>
              <span>{c.iso2}</span>
            </button>
          ))}
        </div>
      </div>

      {/* SVG Multi-Country Yield Curve Chart */}
      <div className="rounded-xl border border-surface-border bg-surface-bg-subtle/50 p-5 space-y-4">
        <div className="flex items-center justify-between text-xs font-bold text-surface-text-muted">
          <div className="flex items-center gap-4">
            {curves.map((c) => (
              <span
                key={c.iso2}
                onClick={() => setActiveCountry(c.iso2)}
                className={`flex items-center gap-1.5 cursor-pointer transition-opacity ${
                  activeCountry === c.iso2 ? "opacity-100 font-extrabold" : "opacity-60 hover:opacity-100"
                }`}
              >
                <span className="h-2 w-3 rounded-full" style={{ backgroundColor: c.colorHex }} />
                <span className="text-surface-text-primary">{c.country}</span>
              </span>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-gain/10 text-gain border border-gain/20">
              India 10Y-2Y Spread: +16 bps (Healthy Slope)
            </span>
          </div>
        </div>

        <div className="relative w-full overflow-x-auto">
          <div className="min-w-[640px]">
            <svg viewBox="0 0 680 260" className="w-full h-auto select-none">
              <defs>
                <linearGradient id="india-curve-grad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="rgb(245 158 11)" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="rgb(245 158 11)" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Horizontal Yield Gridlines */}
              {[0, 2, 4, 6, 8].map((yVal) => (
                <g key={`grid-y-${yVal}`}>
                  <line
                    x1="60"
                    y1={scaleY(yVal)}
                    x2="660"
                    y2={scaleY(yVal)}
                    stroke="rgb(48 54 61)"
                    strokeWidth="1"
                    strokeDasharray="4 4"
                    opacity="0.6"
                  />
                  <text
                    x="50"
                    y={scaleY(yVal) + 4}
                    textAnchor="end"
                    className="text-[10px] font-bold fill-surface-text-muted"
                  >
                    {yVal.toFixed(1)}%
                  </text>
                </g>
              ))}

              {/* Vertical Tenor Guideline Columns */}
              {(["3M", "2Y", "5Y", "10Y", "30Y"] as const).map((tenor) => (
                <g key={`col-${tenor}`}>
                  <line
                    x1={tenorX[tenor]}
                    y1="30"
                    x2={tenorX[tenor]}
                    y2="220"
                    stroke="rgb(48 54 61)"
                    strokeWidth="1"
                    opacity="0.3"
                  />
                  <text
                    x={tenorX[tenor]}
                    y="242"
                    textAnchor="middle"
                    className="text-[11px] font-extrabold fill-surface-text-muted uppercase"
                  >
                    {tenor}
                  </text>
                </g>
              ))}

              {/* Plotted Splines for All Countries */}
              {curves.map((curve) => {
                const isActive = activeCountry === curve.iso2;
                const points = [
                  { x: tenorX["3M"], y: scaleY(curve.tenors["3M"]) },
                  { x: tenorX["2Y"], y: scaleY(curve.tenors["2Y"]) },
                  { x: tenorX["5Y"], y: scaleY(curve.tenors["5Y"]) },
                  { x: tenorX["10Y"], y: scaleY(curve.tenors["10Y"]) },
                  { x: tenorX["30Y"], y: scaleY(curve.tenors["30Y"]) },
                ];

                // Construct smooth cubic Bezier path
                let pathD = `M ${points[0].x} ${points[0].y}`;
                for (let i = 0; i < points.length - 1; i++) {
                  const p0 = points[i];
                  const p1 = points[i + 1];
                  const cx1 = p0.x + (p1.x - p0.x) * 0.45;
                  const cx2 = p0.x + (p1.x - p0.x) * 0.55;
                  pathD += ` C ${cx1} ${p0.y}, ${cx2} ${p1.y}, ${p1.x} ${p1.y}`;
                }

                return (
                  <g key={curve.iso2} className="transition-opacity">
                    {/* Active Area Gradient for Selected Country */}
                    {isActive && (
                      <path
                        d={`${pathD} L ${points[points.length - 1].x} 220 L ${points[0].x} 220 Z`}
                        fill="url(#india-curve-grad)"
                      />
                    )}

                    {/* Smooth Spline Curve */}
                    <path
                      d={pathD}
                      fill="none"
                      stroke={curve.colorHex}
                      strokeWidth={isActive ? 3 : 1.5}
                      opacity={isActive ? 1 : 0.4}
                      className="transition-all"
                    />

                    {/* Tenor Nodes */}
                    {points.map((pt, idx) => (
                      <circle
                        key={idx}
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? 4.5 : 3}
                        fill={curve.colorHex}
                        stroke="rgb(13 17 23)"
                        strokeWidth="1.5"
                        className={isActive ? "ring-2 ring-white" : ""}
                      />
                    ))}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Active Country Term Structure Summary Strip */}
        <div className="p-4 rounded-xl border border-surface-border bg-surface-bg-card grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
          {(["3M", "2Y", "5Y", "10Y", "30Y"] as const).map((tenor) => {
            const val = selectedCurve.tenors[tenor];
            const is10y = tenor === "10Y";

            return (
              <div
                key={tenor}
                className={`p-2 rounded-lg border ${
                  is10y
                    ? "border-brand-primary/50 bg-brand-primary/[0.05]"
                    : "border-surface-border bg-surface-bg-subtle/50"
                }`}
              >
                <div className="text-[10px] font-bold text-surface-text-muted">{tenor} Yield</div>
                <div
                  className={`text-base font-extrabold font-mono mt-0.5 ${
                    is10y ? "text-brand-primary" : "text-surface-text-primary"
                  }`}
                >
                  {val.toFixed(2)}%
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
