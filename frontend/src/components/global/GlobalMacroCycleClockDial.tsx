"use client";

import React, { useState } from "react";
import { MACRO_CYCLE_DATA } from "@/lib/globalMarketsData";
import { MacroRegime } from "@/lib/globalMarketsTypes";
import { Activity, CheckCircle2 } from "lucide-react";

export const GlobalMacroCycleClockDial: React.FC = () => {
  const [selectedRegime, setSelectedRegime] = useState<MacroRegime>(MACRO_CYCLE_DATA.currentRegime);

  // Convert cycle score (-100 to +100) to compass needle rotation degrees (-90deg to +90deg)
  const needleAngle = (MACRO_CYCLE_DATA.cycleScore / 100) * 85;

  const currentDetails = MACRO_CYCLE_DATA.quadrants.find((q) => q.name === selectedRegime) || MACRO_CYCLE_DATA.quadrants[0];

  return (
    <div className="rounded-2xl border border-surface-border/80 bg-surface-bg-card p-6 md:p-8 shadow-sm space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-surface-border/60 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-primary mb-1">
            <Activity className="h-3.5 w-3.5" />
            <span>Interactive Circular Macro Cycle Radar</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-surface-text-primary">
            Economic Cycle Compass Dial & Historical Trajectory
          </h2>
          <p className="text-sm text-surface-text-secondary mt-1">
            Visualizing the business cycle plane across growth and inflation vectors with rotating regime needle.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-3 py-1.5 rounded-lg text-xs font-bold bg-gain/10 text-gain border border-gain/20 flex items-center gap-1.5">
            <span>Cycle Momentum Score: +{MACRO_CYCLE_DATA.cycleScore}</span>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Circular SVG Compass Radar */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center p-4">
          <div className="relative w-64 h-64 sm:w-72 sm:h-72 select-none">
            <svg viewBox="0 0 300 300" className="w-full h-full transform">
              {/* Outer Background Circle */}
              <circle cx="150" cy="150" r="135" className="fill-surface-bg-subtle/40 stroke-surface-border stroke-2" />

              {/* 4 Quadrant Wedge Arcs */}
              {/* Top-Right: Recovery / Expansion (0 to 90 deg) */}
              <path
                d="M 150 150 L 150 20 A 130 130 0 0 1 280 150 Z"
                className={`transition-colors cursor-pointer ${
                  selectedRegime === "RECOVERY"
                    ? "fill-gain/25 stroke-gain stroke-2"
                    : "fill-gain/10 hover:fill-gain/20 stroke-transparent"
                }`}
                onClick={() => setSelectedRegime("RECOVERY")}
              />

              {/* Top-Left: Overheat (270 to 360 deg) */}
              <path
                d="M 150 150 L 20 150 A 130 130 0 0 1 150 20 Z"
                className={`transition-colors cursor-pointer ${
                  selectedRegime === "OVERHEAT"
                    ? "fill-warning/25 stroke-warning stroke-2"
                    : "fill-warning/10 hover:fill-warning/20 stroke-transparent"
                }`}
                onClick={() => setSelectedRegime("OVERHEAT")}
              />

              {/* Bottom-Left: Stagflation (180 to 270 deg) */}
              <path
                d="M 150 150 L 20 150 A 130 130 0 0 0 150 280 Z"
                className={`transition-colors cursor-pointer ${
                  selectedRegime === "STAGFLATION"
                    ? "fill-loss/25 stroke-loss stroke-2"
                    : "fill-loss/10 hover:fill-loss/20 stroke-transparent"
                }`}
                onClick={() => setSelectedRegime("STAGFLATION")}
              />

              {/* Bottom-Right: Contraction / Reflation (90 to 180 deg) */}
              <path
                d="M 150 150 L 150 280 A 130 130 0 0 0 280 150 Z"
                className={`transition-colors cursor-pointer ${
                  selectedRegime === "CONTRACTION" || selectedRegime === "REFLATION"
                    ? "fill-accent/25 stroke-accent stroke-2"
                    : "fill-accent/10 hover:fill-accent/20 stroke-transparent"
                }`}
                onClick={() => setSelectedRegime("CONTRACTION")}
              />

              {/* Coordinate Grid Crosshairs */}
              <line x1="20" y1="150" x2="280" y2="150" className="stroke-surface-border/80 stroke-1 stroke-dasharray-2" />
              <line x1="150" y1="20" x2="150" y2="280" className="stroke-surface-border/80 stroke-1 stroke-dasharray-2" />

              {/* Quadrant Axis Labels */}
              <text x="150" y="14" textAnchor="middle" className="text-[10px] font-bold fill-surface-text-muted">
                + ACCELERATING GROWTH
              </text>
              <text x="150" y="296" textAnchor="middle" className="text-[10px] font-bold fill-surface-text-muted">
                - DECELERATING GROWTH
              </text>
              <text x="290" y="153" textAnchor="end" className="text-[9px] font-bold fill-gain">
                DISINFLATION
              </text>
              <text x="10" y="153" textAnchor="start" className="text-[9px] font-bold fill-loss">
                INFLATION
              </text>

              {/* Quadrant Title Watermarks */}
              <text x="215" y="85" textAnchor="middle" className="text-[11px] font-extrabold fill-gain">
                RECOVERY
              </text>
              <text x="85" y="85" textAnchor="middle" className="text-[11px] font-extrabold fill-warning">
                OVERHEAT
              </text>
              <text x="85" y="215" textAnchor="middle" className="text-[11px] font-extrabold fill-loss">
                STAGFLATION
              </text>
              <text x="215" y="215" textAnchor="middle" className="text-[11px] font-extrabold fill-accent">
                CONTRACTION
              </text>

              {/* Center Pivot Dial */}
              <circle cx="150" cy="150" r="16" className="fill-surface-bg-card stroke-brand-primary stroke-2" />

              {/* Rotating Compass Needle */}
              <g transform={`rotate(${needleAngle}, 150, 150)`}>
                {/* Pointer Arrow */}
                <polygon points="150,35 144,150 156,150" className="fill-brand-primary shadow-lg" />
                <circle cx="150" cy="35" r="4" className="fill-brand-primary animate-pulse" />
              </g>

              <circle cx="150" cy="150" r="6" className="fill-brand-primary" />
            </svg>
          </div>

          <div className="mt-3 text-center">
            <div className="text-xs font-bold text-surface-text-primary">Active Macro Compass Position</div>
            <div className="text-[11px] text-surface-text-muted mt-0.5">Pointing to: <strong>Recovery / Resilient Expansion</strong></div>
          </div>
        </div>

        {/* Quadrant Analysis & Asset Allocation Playbook */}
        <div className="lg:col-span-7 space-y-4">
          <div className="p-4 rounded-xl border border-surface-border bg-surface-bg-subtle/50 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-brand-primary uppercase tracking-wider">
                Selected Regime Details
              </span>
              <span className="text-xs font-extrabold text-surface-text-primary">
                {currentDetails.name}
              </span>
            </div>
            <p className="text-xs text-surface-text-secondary leading-relaxed">
              {currentDetails.description}
            </p>
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-bold text-surface-text-muted uppercase tracking-wider">
              Empirical Outperforming Asset Classes
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {currentDetails.historicalBestAssets.map((asset) => (
                <div
                  key={asset}
                  className="p-2.5 rounded-lg border border-surface-border bg-surface-bg-card flex items-center gap-2"
                >
                  <CheckCircle2 className="h-4 w-4 text-gain shrink-0" />
                  <span className="text-xs font-medium text-surface-text-primary">{asset}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-surface-border/60 text-xs text-surface-text-muted">
            Major Economies Positioned Here:{" "}
            <strong className="text-surface-text-secondary">{currentDetails.countriesInRegime.join(", ")}</strong>
          </div>
        </div>
      </div>
    </div>
  );
};
