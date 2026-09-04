"use client";

import React, { useState } from "react";
import { MACRO_CYCLE_DATA } from "@/lib/globalMarketsData";
import { MacroRegime } from "@/lib/globalMarketsTypes";
import { Activity, Compass } from "lucide-react";

export const GlobalMacroCycleClockDial: React.FC = () => {
  const [selectedRegime, setSelectedRegime] = useState<MacroRegime>(MACRO_CYCLE_DATA.currentRegime);

  // Convert cycle score (-100 to +100) to compass needle rotation degrees (-90deg to +90deg)
  const needleAngle = (MACRO_CYCLE_DATA.cycleScore / 100) * 85;

  const currentDetails =
    MACRO_CYCLE_DATA.quadrants.find((q) => q.name === selectedRegime) || MACRO_CYCLE_DATA.quadrants[0];

  return (
    <div
      data-testid="global-macro-cycle-clock-dial"
      className="rounded-2xl border border-surface-border bg-surface-bg-card p-6 md:p-8 shadow-xl space-y-6"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-surface-border pb-5">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-primary mb-1">
            <Compass className="h-3.5 w-3.5" />
            <span>Interactive Circular Macro Cycle Radar</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-surface-text-primary">
            Economic Cycle Compass Dial & Historical Trajectory
          </h2>
          <p className="text-sm text-surface-text-secondary mt-1 max-w-2xl leading-relaxed">
            Visualizing the business cycle plane across growth and inflation vectors with active rotating regime needle and historical macro trajectory.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-gain/10 text-gain border border-gain/30 flex items-center gap-1.5 shadow-sm">
            <Activity className="h-3.5 w-3.5" />
            <span>Cycle Momentum Score: +{MACRO_CYCLE_DATA.cycleScore} (Expansionary)</span>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Circular SVG Compass Radar */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center p-4 rounded-xl border border-surface-border bg-surface-bg-subtle/40">
          <div className="relative w-64 h-64 sm:w-72 sm:h-72 select-none">
            <svg viewBox="0 0 300 300" className="w-full h-full">
              <defs>
                {/* Radial Quadrant Gradients */}
                <radialGradient id="recov-grad" cx="65%" cy="35%" r="60%">
                  <stop offset="0%" stopColor="rgb(52 211 153)" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="rgb(52 211 153)" stopOpacity="0.1" />
                </radialGradient>
                <radialGradient id="overheat-grad" cx="35%" cy="35%" r="60%">
                  <stop offset="0%" stopColor="rgb(245 158 11)" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="rgb(245 158 11)" stopOpacity="0.1" />
                </radialGradient>
                <radialGradient id="stag-grad" cx="35%" cy="65%" r="60%">
                  <stop offset="0%" stopColor="rgb(248 113 113)" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="rgb(248 113 113)" stopOpacity="0.1" />
                </radialGradient>
                <radialGradient id="contract-grad" cx="65%" cy="65%" r="60%">
                  <stop offset="0%" stopColor="rgb(56 189 248)" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="rgb(56 189 248)" stopOpacity="0.1" />
                </radialGradient>
              </defs>

              {/* Outer Metallic Bezel Circle */}
              <circle cx="150" cy="150" r="142" fill="rgb(22 27 34)" stroke="rgb(48 54 61)" strokeWidth="4" />
              <circle cx="150" cy="150" r="135" fill="rgb(13 17 23)" stroke="rgb(48 54 61)" strokeWidth="1.5" />

              {/* 4 Quadrant Wedge Arcs */}
              {/* Top-Right: Recovery / Expansion */}
              <path
                d="M 150 150 L 150 20 A 130 130 0 0 1 280 150 Z"
                fill="url(#recov-grad)"
                stroke={selectedRegime === "RECOVERY" ? "rgb(52 211 153)" : "rgba(52, 211, 153, 0.4)"}
                strokeWidth={selectedRegime === "RECOVERY" ? "2.5" : "1"}
                className="cursor-pointer transition-all hover:opacity-90"
                onClick={() => setSelectedRegime("RECOVERY")}
              />

              {/* Top-Left: Overheat */}
              <path
                d="M 150 150 L 20 150 A 130 130 0 0 1 150 20 Z"
                fill="url(#overheat-grad)"
                stroke={selectedRegime === "OVERHEAT" ? "rgb(245 158 11)" : "rgba(245, 158, 11, 0.4)"}
                strokeWidth={selectedRegime === "OVERHEAT" ? "2.5" : "1"}
                className="cursor-pointer transition-all hover:opacity-90"
                onClick={() => setSelectedRegime("OVERHEAT")}
              />

              {/* Bottom-Left: Stagflation */}
              <path
                d="M 150 150 L 20 150 A 130 130 0 0 0 150 280 Z"
                fill="url(#stag-grad)"
                stroke={selectedRegime === "STAGFLATION" ? "rgb(248 113 113)" : "rgba(248, 113, 113, 0.4)"}
                strokeWidth={selectedRegime === "STAGFLATION" ? "2.5" : "1"}
                className="cursor-pointer transition-all hover:opacity-90"
                onClick={() => setSelectedRegime("STAGFLATION")}
              />

              {/* Bottom-Right: Contraction / Reflation */}
              <path
                d="M 150 150 L 150 280 A 130 130 0 0 0 280 150 Z"
                fill="url(#contract-grad)"
                stroke={selectedRegime === "CONTRACTION" || selectedRegime === "REFLATION" ? "rgb(56 189 248)" : "rgba(56, 189, 248, 0.4)"}
                strokeWidth={selectedRegime === "CONTRACTION" || selectedRegime === "REFLATION" ? "2.5" : "1"}
                className="cursor-pointer transition-all hover:opacity-90"
                onClick={() => setSelectedRegime("CONTRACTION")}
              />

              {/* Coordinate Grid Crosshairs */}
              <line x1="20" y1="150" x2="280" y2="150" stroke="rgb(48 54 61)" strokeWidth="1.5" strokeDasharray="3 3" />
              <line x1="150" y1="20" x2="150" y2="280" stroke="rgb(48 54 61)" strokeWidth="1.5" strokeDasharray="3 3" />

              {/* Quadrant Axis Labels */}
              <text x="150" y="14" textAnchor="middle" className="text-[10px] font-extrabold fill-surface-text-muted">
                + ACCELERATING GROWTH
              </text>
              <text x="150" y="296" textAnchor="middle" className="text-[10px] font-extrabold fill-surface-text-muted">
                - SLOWING GROWTH
              </text>
              <text x="10" y="154" textAnchor="start" className="text-[10px] font-extrabold fill-surface-text-muted">
                + INFLATION
              </text>
              <text x="290" y="154" textAnchor="end" className="text-[10px] font-extrabold fill-surface-text-muted">
                - DISINFLATION
              </text>

              {/* Quadrant Title Watermarks */}
              <text x="210" y="90" textAnchor="middle" className="text-[10px] font-extrabold fill-gain uppercase">
                RECOVERY / EXPANSION
              </text>
              <text x="90" y="90" textAnchor="middle" className="text-[10px] font-extrabold fill-warning uppercase">
                OVERHEAT
              </text>
              <text x="90" y="220" textAnchor="middle" className="text-[10px] font-extrabold fill-loss uppercase">
                STAGFLATION
              </text>
              <text x="210" y="220" textAnchor="middle" className="text-[10px] font-extrabold fill-info uppercase">
                REFLATION
              </text>

              {/* Historical Trajectory Path */}
              <path
                d="M 120 180 Q 135 120, 195 95"
                fill="none"
                stroke="rgb(52 211 153)"
                strokeWidth="2"
                strokeDasharray="4 4"
                opacity="0.8"
              />
              <circle cx="120" cy="180" r="3" fill="rgb(139 148 158)" />
              <circle cx="155" cy="130" r="3" fill="rgb(139 148 158)" />
              <circle cx="195" cy="95" r="4.5" fill="rgb(52 211 153)" className="animate-pulse" />

              {/* Rotating Compass Needle */}
              <g transform={`rotate(${needleAngle}, 150, 150)`}>
                {/* Needle Blade */}
                <polygon points="150,30 144,150 156,150" fill="rgb(245 158 11)" />
                <polygon points="150,230 145,150 155,150" fill="rgb(139 148 158)" opacity="0.6" />
                {/* Center Pivot Cap */}
                <circle cx="150" cy="150" r="9" fill="rgb(245 158 11)" stroke="rgb(13 17 23)" strokeWidth="3" />
                <circle cx="150" cy="150" r="3" fill="rgb(255 255 255)" />
              </g>
            </svg>
          </div>

          <div className="text-[11px] text-surface-text-muted mt-3 text-center">
            Click any quadrant to view regime asset allocation playbook
          </div>
        </div>

        {/* Selected Quadrant Deep Dossier */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-xl border border-surface-border bg-surface-bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-brand-primary uppercase tracking-wider">
                Regime Blueprint
              </span>
              <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-gain/10 text-gain border border-gain/20">
                {currentDetails.name === "RECOVERY"
                  ? "Accelerating Growth • Falling Inflation"
                  : currentDetails.name === "OVERHEAT"
                  ? "Peak Growth • Rising Inflation"
                  : currentDetails.name === "STAGFLATION"
                  ? "Slowing Growth • High Inflation"
                  : currentDetails.name === "CONTRACTION"
                  ? "Declining Growth • Deflationary"
                  : "Bottoming Growth • Stimulus Infusion"}
              </span>
            </div>

            <h3 className="text-xl font-bold text-surface-text-primary">
              {currentDetails.name} Phase
            </h3>
            <p className="text-xs text-surface-text-secondary leading-relaxed">
              {currentDetails.description}
            </p>
          </div>

          {/* Asset Allocation & Winning Equities */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-surface-border bg-surface-bg-card p-4 space-y-2">
              <div className="text-[11px] font-bold text-surface-text-muted uppercase tracking-wider">
                Winning Global Asset Classes
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {(currentDetails.historicalBestAssets || []).map((asset) => (
                  <span
                    key={asset}
                    className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-gain/10 text-gain border border-gain/20"
                  >
                    {asset}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-surface-border bg-surface-bg-card p-4 space-y-2">
              <div className="text-[11px] font-bold text-surface-text-muted uppercase tracking-wider">
                Favored Geographic Allocations
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {(currentDetails.countriesInRegime || []).map((country) => (
                  <span
                    key={country}
                    className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-brand-primary/10 text-brand-primary border border-brand-primary/20"
                  >
                    {country}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Institutional Regime Context */}
          <div className="rounded-xl border border-surface-border bg-surface-bg-subtle/50 p-4">
            <div className="text-[10px] text-surface-text-muted uppercase font-bold">Institutional Macro Synthesis</div>
            <div className="text-xs text-surface-text-secondary leading-relaxed mt-1">
              {MACRO_CYCLE_DATA.regimeSummary}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
