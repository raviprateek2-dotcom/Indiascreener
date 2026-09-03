"use client";

import React, { useState } from "react";
import { CRISIS_REPLAY_SCENARIOS } from "@/lib/globalMarketsData";
import { History, ShieldCheck } from "lucide-react";
import { GlobalCrisisDrawdownChart } from "./GlobalCrisisDrawdownChart";

export const GlobalCrisisSimulator: React.FC = () => {
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(CRISIS_REPLAY_SCENARIOS[0]?.id || "covid_2020");

  const activeCrisis = CRISIS_REPLAY_SCENARIOS.find((c) => c.id === selectedScenarioId) || CRISIS_REPLAY_SCENARIOS[0];

  return (
    <div className="space-y-6">
      {/* Visual Drawdown Trajectory Curve */}
      <GlobalCrisisDrawdownChart />

      <div className="rounded-2xl border border-surface-border/80 bg-surface-bg-card p-6 md:p-8 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-surface-border/60 pb-5">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-primary mb-1">
              <History className="h-3.5 w-3.5" />
              <span>Pillar 9 • Historical Crisis Replay & Stress-Testing</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-surface-text-primary">
              Global Shock Replay Matrix & India Decoupling
            </h2>
            <p className="text-sm text-surface-text-secondary mt-1">
              Analyzing historical drawdowns (2020 Covid, 2008 GFC, 2022 Fed Rate Shock, 2013 Taper Tantrum) to understand Indian resilience.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {CRISIS_REPLAY_SCENARIOS.map((scenario) => {
            const isSelected = scenario.id === selectedScenarioId;

            return (
              <button
                key={scenario.id}
                onClick={() => setSelectedScenarioId(scenario.id)}
                className={`p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between ${
                  isSelected
                    ? "border-brand-primary bg-brand-primary/10 shadow-sm ring-2 ring-brand-primary/40 text-surface-text-primary"
                    : "border-surface-border/80 bg-surface-bg-subtle/40 hover:bg-surface-bg-subtle text-surface-text-secondary"
                }`}
              >
                <div>
                  <div className="text-xs font-bold leading-tight">{scenario.name}</div>
                  <div className="text-[10px] text-surface-text-muted mt-1">{scenario.period}</div>
                </div>
                <div className="mt-3 pt-2 border-t border-surface-border/50 flex items-center justify-between text-[11px]">
                  <span className="text-loss font-bold">Nifty: {scenario.nifty50DrawdownPct}%</span>
                  <span className="text-surface-text-muted">{scenario.recoveryDurationDays}d Recovery</span>
                </div>
              </button>
            );
          })}
        </div>

        {activeCrisis && (
          <div className="rounded-2xl border border-surface-border/80 bg-surface-bg-subtle/50 p-6 space-y-6 animate-in fade-in-50 duration-200">
            <div className="border-b border-surface-border/60 pb-4">
              <div className="text-xs font-bold text-brand-primary uppercase tracking-wider">
                {activeCrisis.period}
              </div>
              <h3 className="text-xl font-bold text-surface-text-primary mt-0.5">{activeCrisis.name}</h3>
              <p className="text-xs text-surface-text-secondary mt-1 leading-relaxed">
                <strong>Systemic Trigger:</strong> {activeCrisis.globalTrigger}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              <div className="rounded-xl border border-surface-border bg-surface-bg-card p-3.5">
                <div className="text-[10px] text-surface-text-muted uppercase font-bold">S&P 500 Peak Drawdown</div>
                <div className="text-base font-extrabold text-loss mt-1">
                  {activeCrisis.sp500DrawdownPct.toFixed(1)}%
                </div>
              </div>

              <div className="rounded-xl border border-surface-border bg-surface-bg-card p-3.5">
                <div className="text-[10px] text-surface-text-muted uppercase font-bold">Nifty 50 Peak Drawdown</div>
                <div className="text-base font-extrabold text-loss mt-1">
                  {activeCrisis.nifty50DrawdownPct.toFixed(1)}%
                </div>
              </div>

              <div className="rounded-xl border border-surface-border bg-surface-bg-card p-3.5">
                <div className="text-[10px] text-surface-text-muted uppercase font-bold">USD/INR Depreciation</div>
                <div className="text-base font-extrabold text-surface-text-primary mt-1">
                  +{activeCrisis.usdInrMovePct.toFixed(1)}%
                </div>
              </div>

              <div className="rounded-xl border border-surface-border bg-surface-bg-card p-3.5">
                <div className="text-[10px] text-surface-text-muted uppercase font-bold">Brent Crude Shock</div>
                <div className="text-base font-extrabold text-surface-text-primary mt-1">
                  {activeCrisis.brentCrudeMovePct > 0 ? `+${activeCrisis.brentCrudeMovePct}%` : `${activeCrisis.brentCrudeMovePct}%`}
                </div>
              </div>

              <div className="rounded-xl border border-surface-border bg-surface-bg-card p-3.5">
                <div className="text-[10px] text-surface-text-muted uppercase font-bold">Recovery Duration</div>
                <div className="text-base font-extrabold text-gain mt-1">
                  {activeCrisis.recoveryDurationDays} Days
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-brand-primary/40 bg-brand-primary/[0.03] p-4 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-brand-primary uppercase tracking-wider">
                <ShieldCheck className="h-4 w-4" /> Core Structural Lesson for Indian Investors
              </div>
              <p className="text-xs text-surface-text-secondary leading-relaxed font-medium">
                {activeCrisis.keyLessonForIndianInvestors}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
