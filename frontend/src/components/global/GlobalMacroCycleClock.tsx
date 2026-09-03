"use client";

import React, { useState } from "react";
import { MACRO_CYCLE_DATA } from "@/lib/globalMarketsData";
import { MacroRegime } from "@/lib/globalMarketsTypes";
import { Clock, CheckCircle2, Activity } from "lucide-react";
import { GlobalMacroCycleClockDial } from "./GlobalMacroCycleClockDial";

export const GlobalMacroCycleClock: React.FC = () => {
  const [selectedQuadrant, setSelectedQuadrant] = useState<MacroRegime>(MACRO_CYCLE_DATA.currentRegime);

  const activeData = MACRO_CYCLE_DATA.quadrants.find((q) => q.name === selectedQuadrant) || MACRO_CYCLE_DATA.quadrants[0];

  return (
    <div className="space-y-6">
      {/* Visual Circular Radar Dial */}
      <GlobalMacroCycleClockDial />

      <div className="rounded-2xl border border-surface-border/80 bg-surface-bg-card p-6 md:p-8 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-surface-border/60 pb-5">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-primary mb-1">
              <Clock className="h-3.5 w-3.5" />
              <span>Pillar 3 • Macro Economic Cycle Clock & Asset Allocation</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-surface-text-primary">
              Global Growth & Inflation Quadrants Breakdown
            </h2>
            <p className="text-sm text-surface-text-secondary mt-1">
              Bridgewater / Merrill Lynch 4-Quadrant Macro Model showing where major economies are positioned in the business cycle.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1.5 rounded-lg text-xs font-bold bg-gain/10 text-gain border border-gain/20 flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5" />
              <span>Active Regime: {MACRO_CYCLE_DATA.currentRegime}</span>
            </span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-surface-bg-subtle border border-surface-border/60 text-xs text-surface-text-secondary leading-relaxed">
          <strong className="text-surface-text-primary">Institutional Synthesis:</strong> {MACRO_CYCLE_DATA.regimeSummary}
        </div>

        {/* 4 Quadrants Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {MACRO_CYCLE_DATA.quadrants.map((quadrant) => {
            const isCurrent = quadrant.name === MACRO_CYCLE_DATA.currentRegime;
            const isSelected = quadrant.name === selectedQuadrant;

            return (
              <div
                key={quadrant.name}
                onClick={() => setSelectedQuadrant(quadrant.name)}
                className={`cursor-pointer rounded-xl border p-4 space-y-3 transition-all flex flex-col justify-between ${
                  isSelected
                    ? "border-brand-primary bg-brand-primary/10 shadow-md ring-2 ring-brand-primary/40"
                    : isCurrent
                    ? "border-gain/40 bg-gain/[0.04]"
                    : "border-surface-border/80 bg-surface-bg-subtle/40 hover:bg-surface-bg-subtle"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-surface-text-primary">{quadrant.name}</h4>
                    {isCurrent && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-gain/10 text-gain border border-gain/20">
                        CURRENT
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-surface-text-secondary mt-2 leading-relaxed">
                    {quadrant.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-surface-border/50 text-[11px] text-surface-text-muted">
                  Countries: <strong className="text-surface-text-secondary">{quadrant.countriesInRegime.slice(0, 3).join(", ")}</strong>
                </div>
              </div>
            );
          })}
        </div>

        {/* Detailed Winning Assets for Selected Quadrant */}
        {activeData && (
          <div className="rounded-xl border border-surface-border bg-surface-bg-subtle/60 p-5 space-y-4 animate-in fade-in-50 duration-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-surface-border pb-3">
              <div>
                <h3 className="text-sm font-bold text-surface-text-primary">
                  Historical Winning Asset Classes during &quot;{activeData.name}&quot;
                </h3>
                <p className="text-xs text-surface-text-secondary mt-0.5">
                  Empirical backtested outperforming asset classes and investment playbooks for Indian capital.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {activeData.historicalBestAssets.map((asset) => (
                <div
                  key={asset}
                  className="p-3 rounded-lg border border-surface-border bg-surface-bg-card flex items-center gap-2"
                >
                  <CheckCircle2 className="h-4 w-4 text-gain shrink-0" />
                  <span className="text-xs font-semibold text-surface-text-primary">{asset}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
