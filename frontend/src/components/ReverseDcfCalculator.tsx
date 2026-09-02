"use client";

import React, { useState, useMemo } from "react";
import { formatCurrency, formatPercent } from "@/lib/format";
import { calculateDcf, calculateImpliedGrowthRate } from "@/lib/dcfCalculator";

export interface ReverseDcfProps {
  symbol: string;
  name: string;
  cmp: number;
  freeCashFlowCr: number;
  cashAndEquivCr?: number;
  totalDebtCr?: number;
  sharesOutstandingCr?: number;
  eps?: number;
  pe?: number;
  historical3yGrowth?: number;
}

export function ReverseDcfCalculator({
  symbol,
  name,
  cmp,
  freeCashFlowCr,
  cashAndEquivCr = 0,
  totalDebtCr = 0,
  sharesOutstandingCr = 100,
  historical3yGrowth = 12.5,
}: ReverseDcfProps) {
  const [discountRatePct, setDiscountRatePct] = useState(11.5);
  const [terminalGrowthPct, setTerminalGrowthPct] = useState(4.5);
  const [forecastYears, setForecastYears] = useState(10);

  const effectiveFcfCr = freeCashFlowCr > 0 ? freeCashFlowCr : Math.max(100, cmp * sharesOutstandingCr * 0.03);

  const baseInputs = useMemo(
    () => ({
      freeCashFlowCr: effectiveFcfCr,
      forecastYears,
      terminalGrowthPct,
      discountRatePct,
      cashAndEquivCr,
      totalDebtCr,
      sharesOutstandingCr,
    }),
    [effectiveFcfCr, forecastYears, terminalGrowthPct, discountRatePct, cashAndEquivCr, totalDebtCr, sharesOutstandingCr]
  );

  const impliedGrowth = useMemo(() => {
    return calculateImpliedGrowthRate(cmp, baseInputs);
  }, [cmp, baseInputs]);

  const expectationZone = useMemo(() => {
    if (impliedGrowth < 6) return { label: "Conservative", color: "text-gain-strong bg-gain/10 border-gain/30" };
    if (impliedGrowth <= 15) return { label: "Fair / Reasonable", color: "text-accent bg-accent/10 border-accent/30" };
    if (impliedGrowth <= 22) return { label: "High Growth Priced In", color: "text-series-2 bg-series-2/10 border-series-2/30" };
    return { label: "Hyper-Optimistic", color: "text-loss-strong bg-loss/10 border-loss/30" };
  }, [impliedGrowth]);

  const projectedDcf = useMemo(() => {
    try {
      return calculateDcf({ ...baseInputs, growthRatePct: impliedGrowth });
    } catch {
      return null;
    }
  }, [baseInputs, impliedGrowth]);

  return (
    <div className="rounded-2xl border border-border/80 bg-surface/90 backdrop-blur-md p-5 sm:p-7 shadow-lg flex flex-col gap-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-accent animate-pulse" />
            <span className="text-[11px] uppercase tracking-wider font-mono font-bold text-accent">
              Reverse DCF Valuation Engine
            </span>
          </div>
          <h3 className="font-display text-lg sm:text-xl font-extrabold text-text-primary mt-1">
            Market-Implied FCF Growth Rate
          </h3>
          <p className="text-xs text-text-secondary mt-0.5">
            What 10-year Free Cash Flow growth is {name} ({symbol}) pricing in at {formatCurrency(cmp)}?
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <span className="text-[10px] uppercase font-mono text-text-secondary block">
              Market Price
            </span>
            <span className="font-mono text-lg font-bold text-text-primary">
              {formatCurrency(cmp)}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl border border-border/80 bg-surface-muted/60 flex flex-col justify-between gap-3">
          <span className="text-xs font-semibold text-text-secondary">
            Priced-In 10Y FCF Growth
          </span>
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-3xl sm:text-4xl font-extrabold text-accent">
              {impliedGrowth > 0 ? `+${impliedGrowth}%` : `${impliedGrowth}%`}
            </span>
            <span className="text-xs text-text-secondary">p.a.</span>
          </div>
          <div className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold self-start ${expectationZone.color}`}>
            <span>●</span>
            <span>{expectationZone.label}</span>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-border/80 bg-surface-muted/60 flex flex-col justify-between gap-3">
          <span className="text-xs font-semibold text-text-secondary">
            Historical 3Y Sales Growth
          </span>
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-2xl sm:text-3xl font-bold text-text-primary">
              {formatPercent(historical3yGrowth)}
            </span>
            <span className="text-xs text-text-secondary">CAGR</span>
          </div>
          <p className="text-[11px] text-text-secondary leading-tight">
            {impliedGrowth > historical3yGrowth
              ? `Market expects acceleration (+${(impliedGrowth - historical3yGrowth).toFixed(1)}% vs historical).`
              : `Market expects deceleration (${(impliedGrowth - historical3yGrowth).toFixed(1)}% vs historical).`}
          </p>
        </div>

        <div className="p-4 rounded-xl border border-border/80 bg-surface-muted/60 flex flex-col justify-between gap-3">
          <span className="text-xs font-semibold text-text-secondary">
            Assumed Cost of Capital (WACC)
          </span>
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-2xl sm:text-3xl font-bold text-text-primary">
              {discountRatePct}%
            </span>
            <span className="text-xs text-text-secondary">discount</span>
          </div>
          <span className="text-[11px] text-text-secondary font-mono">
            Terminal Growth: {terminalGrowthPct}% perpetual
          </span>
        </div>
      </div>

      <div className="p-5 rounded-xl border border-border/70 bg-surface flex flex-col gap-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-text-primary">
          Adjust Valuation Parameters
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="flex flex-col gap-2">
            <div className="flex justify-between text-xs">
              <span className="text-text-secondary">Discount Rate (WACC)</span>
              <span className="font-mono font-bold text-text-primary">{discountRatePct}%</span>
            </div>
            <input
              type="range"
              min={9}
              max={16}
              step={0.5}
              value={discountRatePct}
              onChange={(e) => setDiscountRatePct(parseFloat(e.target.value))}
              className="w-full accent-accent cursor-pointer"
            />
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex justify-between text-xs">
              <span className="text-text-secondary">Terminal Growth (g)</span>
              <span className="font-mono font-bold text-text-primary">{terminalGrowthPct}%</span>
            </div>
            <input
              type="range"
              min={3}
              max={7}
              step={0.5}
              value={terminalGrowthPct}
              onChange={(e) => setTerminalGrowthPct(parseFloat(e.target.value))}
              className="w-full accent-accent cursor-pointer"
            />
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex justify-between text-xs">
              <span className="text-text-secondary">Forecast Horizon</span>
              <span className="font-mono font-bold text-text-primary">{forecastYears} Years</span>
            </div>
            <input
              type="range"
              min={5}
              max={15}
              step={1}
              value={forecastYears}
              onChange={(e) => setForecastYears(parseInt(e.target.value, 10))}
              className="w-full accent-accent cursor-pointer"
            />
          </div>
        </div>
      </div>

      {projectedDcf && (
        <div className="flex flex-col gap-2 text-xs">
          <span className="font-bold text-text-secondary uppercase tracking-wider text-[11px]">
            Projected Free Cash Flow Schedule (₹ Crores)
          </span>
          <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 overflow-x-auto pb-1">
            {projectedDcf.yearlyCashFlows.map((cf) => (
              <div key={cf.year} className="p-2 rounded-lg bg-surface-muted/40 border border-border/50 text-center">
                <span className="text-[10px] text-text-secondary block font-mono">Y{cf.year}</span>
                <span className="font-mono font-bold text-text-primary block text-[11px] mt-0.5">
                  ₹{cf.fcfCr.toFixed(0)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
