"use client";

import React, { useState } from "react";
import { CRISIS_REPLAY_SCENARIOS } from "@/lib/globalMarketsData";
import { History, Clock } from "lucide-react";

interface GlobalCrisisDrawdownChartProps {
  scenarioId?: string;
}

export const GlobalCrisisDrawdownChart: React.FC<GlobalCrisisDrawdownChartProps> = ({
  scenarioId = "covid_2020",
}) => {
  const [selectedId, setSelectedId] = useState<string>(scenarioId);
  const activeCrisis =
    CRISIS_REPLAY_SCENARIOS.find((c) => c.id === selectedId) || CRISIS_REPLAY_SCENARIOS[0];

  // Normalized points for SVG graph (viewBox: 0 0 620 250)
  const niftyPoints = [
    { day: 0, val: 0 },
    { day: 25, val: activeCrisis.nifty50DrawdownPct * 0.65 },
    { day: 55, val: activeCrisis.nifty50DrawdownPct }, // Trough
    { day: 95, val: activeCrisis.nifty50DrawdownPct * 0.55 },
    { day: 140, val: activeCrisis.nifty50DrawdownPct * 0.25 },
    { day: activeCrisis.recoveryDurationDays, val: 0 },
  ];

  const spPoints = [
    { day: 0, val: 0 },
    { day: 25, val: activeCrisis.sp500DrawdownPct * 0.75 },
    { day: 55, val: activeCrisis.sp500DrawdownPct }, // Trough
    { day: 95, val: activeCrisis.sp500DrawdownPct * 0.65 },
    { day: 140, val: activeCrisis.sp500DrawdownPct * 0.35 },
    { day: activeCrisis.recoveryDurationDays, val: 0 },
  ];

  const scaleX = (d: number) => 60 + (d / activeCrisis.recoveryDurationDays) * 520;
  // Yield scale: 0% at Y: 40, -70% at Y: 210
  const scaleY = (v: number) => 40 + (Math.abs(v) / 70) * 170;

  const niftyPath = niftyPoints.map((p, i) => `${i === 0 ? "M" : "L"} ${scaleX(p.day)} ${scaleY(p.val)}`).join(" ");
  const spPath = spPoints.map((p, i) => `${i === 0 ? "M" : "L"} ${scaleX(p.day)} ${scaleY(p.val)}`).join(" ");

  // Closed area paths
  const niftyArea = `${niftyPath} L ${scaleX(activeCrisis.recoveryDurationDays)} 40 L 60 40 Z`;
  const spArea = `${spPath} L ${scaleX(activeCrisis.recoveryDurationDays)} 40 L 60 40 Z`;

  return (
    <div
      data-testid="global-crisis-drawdown-chart"
      className="rounded-2xl border border-surface-border bg-surface-bg-card p-6 md:p-8 shadow-xl space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-surface-border pb-5">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-primary mb-1">
            <History className="h-3.5 w-3.5" />
            <span>Crisis Replay & Comparative Drawdown Scenarios</span>
          </div>
          <h3 className="text-2xl font-bold tracking-tight text-surface-text-primary">
            Drawdown & Recovery Trajectory Curves
          </h3>
          <p className="text-sm text-surface-text-secondary mt-1 max-w-2xl leading-relaxed">
            Comparing peak selloff magnitude, velocity of decline, and rebound timeline between Nifty 50 and S&P 500.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {CRISIS_REPLAY_SCENARIOS.map((s) => (
            <button
              key={s.id}
              onClick={() => setSelectedId(s.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                selectedId === s.id
                  ? "bg-brand-primary text-black shadow-md ring-2 ring-brand-primary/40"
                  : "bg-surface-bg-subtle text-surface-text-secondary hover:text-surface-text-primary border border-surface-border"
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>
      </div>

      {/* SVG Area Chart */}
      <div className="rounded-xl border border-surface-border bg-surface-bg-subtle/50 p-5 space-y-4">
        <div className="flex items-center justify-between text-xs font-bold text-surface-text-muted">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-3 rounded-full bg-gain" />
              <span className="text-surface-text-primary">Nifty 50 ({activeCrisis.nifty50DrawdownPct}%)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-3 rounded-full bg-info" />
              <span className="text-surface-text-primary">S&P 500 ({activeCrisis.sp500DrawdownPct}%)</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-brand-primary font-bold">
            <Clock className="h-3.5 w-3.5" />
            <span>Full Recovery: {activeCrisis.recoveryDurationDays} Days</span>
          </div>
        </div>

        <div className="relative w-full overflow-x-auto">
          <div className="min-w-[580px]">
            <svg viewBox="0 0 620 240" className="w-full h-auto select-none">
              <defs>
                <linearGradient id="nifty-draw-grad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="rgb(52 211 153)" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="rgb(52 211 153)" stopOpacity="0.0" />
                </linearGradient>
                <linearGradient id="sp-draw-grad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="rgb(56 189 248)" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="rgb(56 189 248)" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Gridlines */}
              <line x1="60" y1="40" x2="580" y2="40" stroke="rgb(48 54 61)" strokeWidth="1.5" />
              <text x="50" y="44" textAnchor="end" className="text-[10px] font-bold fill-surface-text-muted">0% (Peak)</text>

              <line x1="60" y1="95" x2="580" y2="95" stroke="rgb(48 54 61)" strokeWidth="1" strokeDasharray="4 4" opacity="0.5" />
              <text x="50" y="99" textAnchor="end" className="text-[10px] font-bold fill-surface-text-muted">-20%</text>

              <line x1="60" y1="150" x2="580" y2="150" stroke="rgb(48 54 61)" strokeWidth="1" strokeDasharray="4 4" opacity="0.5" />
              <text x="50" y="154" textAnchor="end" className="text-[10px] font-bold fill-surface-text-muted">-40%</text>

              <line x1="60" y1="205" x2="580" y2="205" stroke="rgb(48 54 61)" strokeWidth="1" strokeDasharray="4 4" opacity="0.5" />
              <text x="50" y="209" textAnchor="end" className="text-[10px] font-bold fill-surface-text-muted">-60%</text>

              {/* S&P 500 Area & Line */}
              <path d={spArea} fill="url(#sp-draw-grad)" />
              <path d={spPath} fill="none" stroke="rgb(56 189 248)" strokeWidth="2" />

              {/* Nifty 50 Area & Line */}
              <path d={niftyArea} fill="url(#nifty-draw-grad)" />
              <path d={niftyPath} fill="none" stroke="rgb(52 211 153)" strokeWidth="2.5" />

              {/* Trough Markers */}
              <circle cx={scaleX(55)} cy={scaleY(activeCrisis.nifty50DrawdownPct)} r="4" fill="rgb(52 211 153)" />
              <circle cx={scaleX(55)} cy={scaleY(activeCrisis.sp500DrawdownPct)} r="4" fill="rgb(56 189 248)" />

              {/* Recovery Endpoint Marker */}
              <circle cx={scaleX(activeCrisis.recoveryDurationDays)} cy="40" r="5" fill="rgb(245 158 11)" className="animate-pulse" />
              <text
                x={scaleX(activeCrisis.recoveryDurationDays)}
                y="24"
                textAnchor="middle"
                className="text-[10px] font-extrabold fill-brand-primary"
              >
                100% Retraced ({activeCrisis.recoveryDurationDays}d)
              </text>
            </svg>
          </div>
        </div>

        {/* Shock Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div className="p-3 rounded-lg border border-surface-border bg-surface-bg-card">
            <div className="text-[10px] font-bold text-surface-text-muted">Nifty 50 Max Drawdown</div>
            <div className="text-base font-extrabold text-loss mt-0.5">{activeCrisis.nifty50DrawdownPct}%</div>
          </div>
          <div className="p-3 rounded-lg border border-surface-border bg-surface-bg-card">
            <div className="text-[10px] font-bold text-surface-text-muted">S&P 500 Max Drawdown</div>
            <div className="text-base font-extrabold text-loss mt-0.5">{activeCrisis.sp500DrawdownPct}%</div>
          </div>
          <div className="p-3 rounded-lg border border-surface-border bg-surface-bg-card">
            <div className="text-[10px] font-bold text-surface-text-muted">USD/INR Depreciation</div>
            <div className="text-base font-extrabold text-surface-text-primary mt-0.5">+{activeCrisis.usdInrMovePct}%</div>
          </div>
          <div className="p-3 rounded-lg border border-surface-border bg-surface-bg-card">
            <div className="text-[10px] font-bold text-surface-text-muted">Recovery Speed</div>
            <div className="text-base font-extrabold text-gain mt-0.5">{activeCrisis.recoveryDurationDays} Days</div>
          </div>
        </div>
      </div>
    </div>
  );
};
