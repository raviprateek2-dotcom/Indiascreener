"use client";

import React, { useState } from "react";
import { formatCurrency, formatPercent } from "@/lib/format";
import { lumpsumFutureValue, sipFutureValue } from "@/lib/sipCalculator";
import type { FundDetail } from "@/lib/types";

interface FundSipSimulatorProps {
  fund: FundDetail;
}

export function FundSipSimulator({ fund }: FundSipSimulatorProps) {
  const [mode, setMode] = useState<"sip" | "lumpsum">("sip");
  const [monthlyAmount, setMonthlyAmount] = useState<number>(10000);
  const [lumpsumAmount, setLumpsumAmount] = useState<number>(100000);
  const [durationYears, setDurationYears] = useState<number>(5);

  // Return rate: use fund's 3Y or 5Y or 1Y CAGR, fallback to 14.0%
  const fundRate = fund.return_5y ?? fund.return_3y ?? fund.return_1y ?? 14.0;
  const effectiveRate = Math.max(1, fundRate);

  const totalInvested = mode === "sip" ? monthlyAmount * 12 * durationYears : lumpsumAmount;
  const futureValue =
    mode === "sip"
      ? sipFutureValue(monthlyAmount, effectiveRate, durationYears)
      : lumpsumFutureValue(lumpsumAmount, effectiveRate, durationYears);

  const wealthGain = Math.max(0, futureValue - totalInvested);
  const multiplier = totalInvested > 0 ? futureValue / totalInvested : 1.0;

  const quickAmounts = mode === "sip" ? [5000, 10000, 25000, 50000] : [50000, 100000, 250000, 500000];
  const durations = [1, 3, 5, 10];

  return (
    <div
      className="rounded-xl border border-border bg-surface p-5 flex flex-col gap-5 shadow-sm"
      data-testid="fund-sip-simulator"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/50 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <h3 className="text-sm font-bold text-text-primary uppercase tracking-wider">
              SIP &amp; Wealth Growth Simulator
            </h3>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            Simulate historical compounding returns based on {formatPercent(effectiveRate)} fund CAGR
          </p>
        </div>

        {/* SIP vs Lumpsum Toggle */}
        <div className="inline-flex rounded-lg border border-border bg-surface-muted/30 p-0.5">
          <button
            type="button"
            onClick={() => setMode("sip")}
            className={`rounded px-3 py-1 text-xs font-semibold uppercase transition-all press-scale ${
              mode === "sip" ? "bg-elevated text-accent font-bold shadow-xs" : "text-text-secondary hover:text-text-primary"
            }`}
          >
            Monthly SIP
          </button>
          <button
            type="button"
            onClick={() => setMode("lumpsum")}
            className={`rounded px-3 py-1 text-xs font-semibold uppercase transition-all press-scale ${
              mode === "lumpsum" ? "bg-elevated text-accent font-bold shadow-xs" : "text-text-secondary hover:text-text-primary"
            }`}
          >
            One-Time Lumpsum
          </button>
        </div>
      </div>

      {/* Input Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Amount Selector */}
        <div className="flex flex-col gap-2">
          <label className="text-xs font-semibold text-text-secondary uppercase">
            {mode === "sip" ? "Monthly SIP Contribution (₹)" : "One-Time Investment (₹)"}
          </label>
          <div className="flex flex-wrap gap-1.5">
            {quickAmounts.map((amt) => {
              const isSelected = (mode === "sip" ? monthlyAmount : lumpsumAmount) === amt;
              return (
                <button
                  key={amt}
                  type="button"
                  onClick={() => (mode === "sip" ? setMonthlyAmount(amt) : setLumpsumAmount(amt))}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-mono font-bold transition-all ${
                    isSelected
                      ? "border-accent bg-accent/15 text-accent"
                      : "border-border bg-surface-muted/20 text-text-secondary hover:text-text-primary"
                  }`}
                >
                  ₹{amt.toLocaleString("en-IN")}
                </button>
              );
            })}
          </div>
        </div>

        {/* Horizon Selector */}
        <div className="flex flex-col gap-2">
          <label className="text-xs font-semibold text-text-secondary uppercase">
            Investment Time Horizon
          </label>
          <div className="flex flex-wrap gap-1.5">
            {durations.map((yr) => {
              const isSelected = durationYears === yr;
              return (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setDurationYears(yr)}
                  className={`rounded-lg border px-3 py-1 text-xs font-mono font-bold transition-all ${
                    isSelected
                      ? "border-emerald-500 bg-emerald-500/15 text-emerald-400"
                      : "border-border bg-surface-muted/20 text-text-secondary hover:text-text-primary"
                  }`}
                >
                  {yr} {yr === 1 ? "Year" : "Years"}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Projection Results Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-border/40">
        <div className="p-3.5 rounded-xl border border-border bg-surface-muted/20 flex flex-col gap-1">
          <span className="text-[11px] font-semibold text-text-secondary uppercase">Total Invested</span>
          <span className="text-lg font-bold font-mono text-text-primary">
            ₹{Math.round(totalInvested).toLocaleString("en-IN")}
          </span>
          <span className="text-[10px] text-text-secondary">Principal capital outlay</span>
        </div>

        <div className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 flex flex-col gap-1">
          <span className="text-[11px] font-semibold text-emerald-400 uppercase">Estimated Wealth Gain</span>
          <span className="text-lg font-bold font-mono text-emerald-400">
            +₹{Math.round(wealthGain).toLocaleString("en-IN")}
          </span>
          <span className="text-[10px] text-text-secondary">Compounded returns generated</span>
        </div>

        <div className="p-3.5 rounded-xl border border-accent/30 bg-accent/5 flex flex-col gap-1">
          <span className="text-[11px] font-semibold text-accent uppercase">Projected Corpus</span>
          <span className="text-lg font-bold font-mono text-text-primary">
            ₹{Math.round(futureValue).toLocaleString("en-IN")}
          </span>
          <span className="text-[10px] text-accent font-semibold">{multiplier.toFixed(2)}x Wealth Multiplier</span>
        </div>
      </div>

      {/* Visual Proportional Split Bar */}
      <div className="flex flex-col gap-1.5 pt-1">
        <div className="h-2.5 w-full rounded-full bg-surface-muted/40 overflow-hidden flex">
          <div
            style={{ width: `${Math.min(100, (totalInvested / futureValue) * 100)}%` }}
            className="h-full bg-text-secondary/50 transition-all duration-300"
            title="Invested Amount"
          />
          <div
            style={{ width: `${Math.max(0, (wealthGain / futureValue) * 100)}%` }}
            className="h-full bg-emerald-500 transition-all duration-300"
            title="Wealth Gain"
          />
        </div>
        <div className="flex justify-between text-[10px] text-text-secondary font-mono">
          <span>Invested: {((totalInvested / futureValue) * 100).toFixed(0)}%</span>
          <span className="text-emerald-400">Profit: {((wealthGain / futureValue) * 100).toFixed(0)}%</span>
        </div>
      </div>
    </div>
  );
}
