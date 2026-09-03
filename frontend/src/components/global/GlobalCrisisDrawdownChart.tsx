"use client";

import React from "react";
import { CRISIS_REPLAY_SCENARIOS } from "@/lib/globalMarketsData";

interface GlobalCrisisDrawdownChartProps {
  scenarioId?: string;
}

export const GlobalCrisisDrawdownChart: React.FC<GlobalCrisisDrawdownChartProps> = ({ scenarioId = "covid_2020" }) => {
  const activeCrisis = CRISIS_REPLAY_SCENARIOS.find((c) => c.id === scenarioId) || CRISIS_REPLAY_SCENARIOS[0];

  // Normalized points for SVG graph (width: 580, height: 220)
  const niftyPoints = [
    { day: 0, val: 0 },
    { day: 30, val: activeCrisis.nifty50DrawdownPct * 0.7 },
    { day: 60, val: activeCrisis.nifty50DrawdownPct },
    { day: 90, val: activeCrisis.nifty50DrawdownPct * 0.65 },
    { day: 150, val: activeCrisis.nifty50DrawdownPct * 0.3 },
    { day: activeCrisis.recoveryDurationDays, val: 0 },
  ];

  const spPoints = [
    { day: 0, val: 0 },
    { day: 30, val: activeCrisis.sp500DrawdownPct * 0.8 },
    { day: 60, val: activeCrisis.sp500DrawdownPct },
    { day: 90, val: activeCrisis.sp500DrawdownPct * 0.7 },
    { day: 150, val: activeCrisis.sp500DrawdownPct * 0.4 },
    { day: activeCrisis.recoveryDurationDays, val: 0 },
  ];

  const scaleX = (d: number) => 50 + (d / activeCrisis.recoveryDurationDays) * 500;
  const scaleY = (v: number) => 40 + (Math.abs(v) / 70) * 140;

  const niftyPath = niftyPoints.map((p, i) => `${i === 0 ? "M" : "L"} ${scaleX(p.day)} ${scaleY(p.val)}`).join(" ");
  const spPath = spPoints.map((p, i) => `${i === 0 ? "M" : "L"} ${scaleX(p.day)} ${scaleY(p.val)}`).join(" ");

  return (
    <div className="rounded-xl border border-surface-border bg-surface-bg-card p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-surface-border/60 pb-3">
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-surface-text-primary">
            Drawdown & Recovery Trajectory Curve: {activeCrisis.name}
          </h4>
          <p className="text-[11px] text-surface-text-muted mt-0.5">
            Comparing peak selloff magnitude and recovery velocity between Nifty 50 and S&P 500.
          </p>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-4 rounded bg-gain inline-block" />
            <span className="font-bold text-surface-text-primary">Nifty 50 ({activeCrisis.nifty50DrawdownPct}%)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-4 rounded bg-accent inline-block" />
            <span className="font-bold text-surface-text-primary">S&P 500 ({activeCrisis.sp500DrawdownPct}%)</span>
          </div>
        </div>
      </div>

      {/* SVG Trajectory Chart */}
      <div className="w-full overflow-x-auto">
        <div className="min-w-[560px]">
          <svg viewBox="0 0 580 220" className="w-full h-auto select-none">
            {/* Grid & Baseline */}
            <line x1="50" y1="40" x2="550" y2="40" className="stroke-surface-border stroke-1 stroke-dasharray-4" />
            <text x="45" y="44" textAnchor="end" className="text-[9px] font-bold fill-surface-text-muted">0% (Peak)</text>

            <line x1="50" y1="110" x2="550" y2="110" className="stroke-surface-border/40 stroke-1 stroke-dasharray-4" />
            <text x="45" y="114" textAnchor="end" className="text-[9px] font-bold fill-surface-text-muted">-30%</text>

            <line x1="50" y1="180" x2="550" y2="180" className="stroke-surface-border/40 stroke-1 stroke-dasharray-4" />
            <text x="45" y="184" textAnchor="end" className="text-[9px] font-bold fill-surface-text-muted">-60%</text>

            {/* S&P 500 Path */}
            <path d={spPath} fill="none" className="stroke-accent stroke-2" />

            {/* Nifty 50 Path */}
            <path d={niftyPath} fill="none" className="stroke-gain stroke-2" />

            {/* End Point Markers */}
            <circle cx={scaleX(activeCrisis.recoveryDurationDays)} cy="40" r="4" className="fill-gain" />
            <text
              x={scaleX(activeCrisis.recoveryDurationDays)}
              y="25"
              textAnchor="middle"
              className="text-[9px] font-bold fill-gain"
            >
              Full Recovery ({activeCrisis.recoveryDurationDays} Days)
            </text>
          </svg>
        </div>
      </div>
    </div>
  );
};
