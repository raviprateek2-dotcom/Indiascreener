"use client";

import React from "react";
import { Coins, TrendingUp } from "lucide-react";

export interface DividendAnalyticsData {
  symbol: string;
  company_name: string;
  dividend_yield_pct: number;
  current_dps: number;
  fcf_coverage_ratio: number;
  payout_ratio_pct: number;
  cagr_3yr_pct: number;
  cagr_5yr_pct: number;
  cagr_10yr_pct: number;
  consecutive_dividend_years: number;
  is_sustainable: boolean;
  dps_history: { year: string; dps: number }[];
}

export const SAMPLE_DIVIDEND_DATA: DividendAnalyticsData = {
  symbol: "TCS",
  company_name: "Tata Consultancy Services Ltd",
  dividend_yield_pct: 1.86,
  current_dps: 73.0,
  fcf_coverage_ratio: 3.4, // 3.4x coverage from FCF
  payout_ratio_pct: 54.2,
  cagr_3yr_pct: 14.8,
  cagr_5yr_pct: 16.2,
  cagr_10yr_pct: 18.5,
  consecutive_dividend_years: 20,
  is_sustainable: true,
  dps_history: [
    { year: "FY20", dps: 37.0 },
    { year: "FY21", dps: 38.0 },
    { year: "FY22", dps: 43.0 },
    { year: "FY23", dps: 57.0 },
    { year: "FY24", dps: 69.0 },
    { year: "FY25", dps: 73.0 },
  ],
};

export function DividendSustainabilityAnalyzer({
  data = SAMPLE_DIVIDEND_DATA,
}: {
  data?: DividendAnalyticsData;
}) {
  return (
    <div className="w-full flex flex-col gap-5 rounded-xl border border-border bg-surface p-4 sm:p-6 shadow-xs">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/70 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-gain/10 border border-gain/20">
            <Coins className="w-5 h-5 text-gain" />
          </div>
          <div>
            <h3 className="font-display font-bold text-lg text-text-primary flex items-center gap-2">
              <span>Dividend Sustainability &amp; Cash Flow Coverage</span>
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-gain/10 text-gain border border-gain/20">
                {data.consecutive_dividend_years} YRS UNBROKEN
              </span>
            </h3>
            <p className="text-xs text-text-secondary">
              Free Cash Flow dividend coverage, historical DPS compounding CAGR, and payout safety check.
            </p>
          </div>
        </div>
      </div>

      {/* 4 Core Dividend Health Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center text-xs tabular-nums">
        <div className="p-3.5 rounded-xl bg-surface-elevated border border-border/70">
          <p className="text-[10px] uppercase font-mono tracking-wide text-text-muted">Dividend Yield</p>
          <p className="text-lg font-black text-text-primary mt-0.5">{data.dividend_yield_pct}%</p>
          <p className="text-[10px] text-text-secondary mt-0.5">₹{data.current_dps} / share</p>
        </div>

        <div className="p-3.5 rounded-xl bg-gain/10 border border-gain/25">
          <p className="text-[10px] uppercase font-mono tracking-wide text-gain font-semibold">
            FCF Coverage Ratio
          </p>
          <p className="text-lg font-black text-gain mt-0.5">{data.fcf_coverage_ratio}x</p>
          <p className="text-[10px] text-gain font-medium mt-0.5">Funded 100% by Cash Flow</p>
        </div>

        <div className="p-3.5 rounded-xl bg-surface-elevated border border-border/70">
          <p className="text-[10px] uppercase font-mono tracking-wide text-text-muted">Payout Ratio</p>
          <p className="text-lg font-black text-text-primary mt-0.5">{data.payout_ratio_pct}%</p>
          <p className="text-[10px] text-text-secondary mt-0.5">of Net Profit</p>
        </div>

        <div className="p-3.5 rounded-xl bg-surface-elevated border border-border/70">
          <p className="text-[10px] uppercase font-mono tracking-wide text-text-muted">5-Yr Dividend CAGR</p>
          <p className="text-lg font-black text-accent mt-0.5">+{data.cagr_5yr_pct}%</p>
          <p className="text-[10px] text-text-secondary mt-0.5">Compounded Annually</p>
        </div>
      </div>

      {/* Historical DPS Growth Bars */}
      <div className="p-4 rounded-xl border border-border/70 bg-surface-elevated/40 flex flex-col gap-3">
        <div className="flex items-center justify-between border-b border-border/60 pb-2">
          <span className="font-mono font-bold text-xs uppercase text-text-primary flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-accent" />
            Historical Dividend Per Share (DPS) Trajectory
          </span>
          <span className="text-[11px] font-mono text-gain font-bold">10-Yr CAGR: +{data.cagr_10yr_pct}%</span>
        </div>

        <div className="flex items-end gap-2 h-20 pt-2 px-2">
          {data.dps_history.map((item, idx) => {
            const maxDps = Math.max(...data.dps_history.map((d) => d.dps));
            const heightPct = (item.dps / maxDps) * 100;
            return (
              <div key={idx} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                <span className="text-[10px] font-mono font-bold text-text-primary">₹{item.dps}</span>
                <div style={{ height: `${heightPct}%` }} className="w-full rounded-t bg-gain shadow-xs" />
                <span className="text-[9px] font-mono text-text-muted">{item.year}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
