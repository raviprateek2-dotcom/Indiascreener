"use client";

import React from "react";
import { CENTRAL_BANK_MEETINGS } from "@/lib/globalMarketsData";
import { Landmark, Calendar } from "lucide-react";

export const CentralBankCalendarRadar: React.FC = () => {
  return (
    <div className="rounded-2xl border border-surface-border/80 bg-surface-bg-card p-6 md:p-8 shadow-sm space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-surface-border/60 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-primary mb-1">
            <Landmark className="h-3.5 w-3.5" />
            <span>Pillar 5 • Central Bank Policy Rates & CME FedWatch Radar</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-surface-text-primary">
            Sovereign Monetary Policy & Rate Decision Probabilities
          </h2>
          <p className="text-sm text-surface-text-secondary mt-1">
            Tracking next scheduled MPC / FOMC / ECB meetings, market implied rate cut odds, and monetary transmission into Indian liquidity.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {CENTRAL_BANK_MEETINGS.map((cb) => {
          const isFed = cb.centralBankName === "Federal Reserve";
          const isRbi = cb.centralBankName === "RBI";

          return (
            <div
              key={cb.institution}
              className={`rounded-xl border p-4 space-y-4 flex flex-col justify-between ${
                isRbi
                  ? "border-brand-primary/50 bg-brand-primary/[0.03] ring-1 ring-brand-primary/20"
                  : isFed
                  ? "border-accent/40 bg-accent/[0.02]"
                  : "border-surface-border/80 bg-surface-bg-subtle/30"
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xl leading-none">{cb.flag}</span>
                    <div>
                      <div className="text-xs font-bold text-surface-text-primary">{cb.centralBankName}</div>
                      <div className="text-[11px] text-surface-text-muted">{cb.country}</div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-[10px] text-surface-text-muted font-semibold uppercase">Current Policy Rate</div>
                    <div className="text-sm font-extrabold text-surface-text-primary">{cb.currentRatePct.toFixed(2)}%</div>
                  </div>
                </div>

                <div className="mt-3 p-2.5 rounded-lg bg-surface-bg-card border border-surface-border/60 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-surface-text-muted flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-brand-primary" /> Next Meeting:
                    </span>
                    <strong className="text-surface-text-primary font-semibold">{cb.nextMeetingDate}</strong>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-surface-text-muted">Expected Decision:</span>
                    <span
                      className={`font-bold px-2 py-0.5 rounded text-[11px] ${
                        cb.expectedRateDecision.includes("Cut")
                          ? "bg-gain/10 text-gain"
                          : cb.expectedRateDecision.includes("Hike")
                          ? "bg-loss/10 text-loss"
                          : "bg-surface-bg-subtle text-surface-text-secondary"
                      }`}
                    >
                      {cb.expectedRateDecision}
                    </span>
                  </div>
                </div>

                <div className="mt-3 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-surface-text-muted">
                    <span>Market Probabilities:</span>
                    <span className="text-gain">{cb.probabilityCutPct}% Cut</span>
                    <span className="text-surface-text-secondary">{cb.probabilityHoldPct}% Hold</span>
                    {cb.probabilityHikePct > 0 && <span className="text-loss">{cb.probabilityHikePct}% Hike</span>}
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-full bg-surface-bg-subtle flex border border-surface-border/50">
                    <div
                      style={{ width: `${cb.probabilityCutPct}%` }}
                      className="h-full bg-gain transition-all"
                      title={`Cut: ${cb.probabilityCutPct}%`}
                    />
                    <div
                      style={{ width: `${cb.probabilityHoldPct}%` }}
                      className="h-full bg-surface-text-muted/40 transition-all"
                      title={`Hold: ${cb.probabilityHoldPct}%`}
                    />
                    <div
                      style={{ width: `${cb.probabilityHikePct}%` }}
                      className="h-full bg-loss transition-all"
                      title={`Hike: ${cb.probabilityHikePct}%`}
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-surface-border/50 text-[11px] text-surface-text-secondary leading-relaxed">
                <strong className="text-surface-text-primary font-semibold">India Impact:</strong> {cb.impliedIndiaImpact}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
