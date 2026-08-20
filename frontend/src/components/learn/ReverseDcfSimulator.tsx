"use client";

import { useMemo, useState } from "react";
import { formatCurrency, formatPercent } from "@/lib/format";

export function ReverseDcfSimulator() {
  const [cmp, setCmp] = useState<number>(2400);
  const [eps, setEps] = useState<number>(65);
  const [discountRate, setDiscountRate] = useState<number>(11.5);
  const [terminalGrowth, setTerminalGrowth] = useState<number>(5.0);

  // Reverse DCF solver: Solves for 10-year EPS CAGR implied by current market price
  const impliedCagr = useMemo(() => {
    if (eps <= 0 || cmp <= 0) return 0;
    const r = discountRate / 100;
    const gTerminal = terminalGrowth / 100;

    let low = -0.10;
    let high = 0.60;
    let bestG = 0.12;

    for (let iter = 0; iter < 30; iter++) {
      const mid = (low + high) / 2;
      let pv = 0;
      let currentEps = eps;

      for (let t = 1; t <= 10; t++) {
        currentEps *= (1 + mid);
        pv += currentEps / Math.pow(1 + r, t);
      }

      const terminalEps = currentEps * (1 + gTerminal);
      const terminalValue = terminalEps / (r - gTerminal);
      pv += terminalValue / Math.pow(1 + r, 10);

      if (pv < cmp) {
        low = mid;
      } else {
        high = mid;
      }
      bestG = mid;
    }

    return bestG * 100;
  }, [cmp, eps, discountRate, terminalGrowth]);

  const valuationVerdict = useMemo(() => {
    if (impliedCagr > 25.0) {
      return {
        label: "Priced for Perfection (Ultra High Growth Implied)",
        tone: "text-amber-400 border-amber-500/30 bg-amber-500/10",
        detail: "The current price requires exceptional multi-decade compounding. Any minor growth slowdown may cause valuation derating.",
      };
    }
    if (impliedCagr > 15.0) {
      return {
        label: "Growth Leader Expectations",
        tone: "text-accent border-accent/30 bg-accent/10",
        detail: "Implies strong market share gains outpacing India's nominal GDP growth (~11%).",
      };
    }
    if (impliedCagr > 8.0) {
      return {
        label: "Reasonable / GDP-Aligned Growth",
        tone: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
        detail: "The market is pricing in modest growth aligned with economic expansion. Favorable risk-reward margin of safety.",
      };
    }
    return {
      label: "Deep Value / Turnaround Pricing",
      tone: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
      detail: "The market is pricing in near-zero or negative real growth. Substantial margin of safety if business stabilizes.",
    };
  }, [impliedCagr]);

  return (
    <div className="rounded-xl border border-border bg-surface p-6 flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/50 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded bg-accent/10 px-2 py-0.5 text-label uppercase text-accent font-medium">
              Interactive Lab
            </span>
            <span className="text-label text-text-secondary">Reverse DCF Valuation</span>
          </div>
          <h3 className="font-display text-section-heading text-text-primary mt-1">
            Reverse DCF Implied Growth Rate Solver
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-3 py-1 text-label font-medium border ${valuationVerdict.tone}`}>
            {valuationVerdict.label}
          </span>
        </div>
      </div>

      {/* Sliders Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* CMP Input */}
        <div className="flex flex-col gap-2 rounded-lg border border-border/60 bg-elevated/40 p-4">
          <div className="flex items-center justify-between">
            <label htmlFor="rdcf-cmp-slider" className="text-body font-medium text-text-primary">Current Market Price</label>
            <span className="text-body font-bold text-accent tabular-nums">{formatCurrency(cmp)}</span>
          </div>
          <p className="text-caption text-text-secondary">Current trading price of the stock.</p>
          <input
            id="rdcf-cmp-slider"
            type="range"
            min="100"
            max="10000"
            step="50"
            value={cmp}
            onChange={(e) => setCmp(parseFloat(e.target.value))}
            className="accent-accent cursor-pointer mt-2"
          />
        </div>

        {/* TTM EPS Input */}
        <div className="flex flex-col gap-2 rounded-lg border border-border/60 bg-elevated/40 p-4">
          <div className="flex items-center justify-between">
            <label htmlFor="rdcf-eps-slider" className="text-body font-medium text-text-primary">TTM EPS (₹)</label>
            <span className="text-body font-bold text-accent tabular-nums">₹{eps.toFixed(1)}</span>
          </div>
          <p className="text-caption text-text-secondary">Latest trailing 12-month earnings per share.</p>
          <input
            id="rdcf-eps-slider"
            type="range"
            min="5"
            max="300"
            step="1"
            value={eps}
            onChange={(e) => setEps(parseFloat(e.target.value))}
            className="accent-accent cursor-pointer mt-2"
          />
        </div>

        {/* Discount Rate (WACC) */}
        <div className="flex flex-col gap-2 rounded-lg border border-border/60 bg-elevated/40 p-4">
          <div className="flex items-center justify-between">
            <label htmlFor="rdcf-wacc-slider" className="text-body font-medium text-text-primary">Discount Rate (WACC)</label>
            <span className="text-body font-bold text-accent tabular-nums">{discountRate.toFixed(1)}%</span>
          </div>
          <p className="text-caption text-text-secondary">Required rate of return (Equity risk premium).</p>
          <input
            id="rdcf-wacc-slider"
            type="range"
            min="9.0"
            max="16.0"
            step="0.5"
            value={discountRate}
            onChange={(e) => setDiscountRate(parseFloat(e.target.value))}
            className="accent-accent cursor-pointer mt-2"
          />
        </div>

        {/* Terminal Growth */}
        <div className="flex flex-col gap-2 rounded-lg border border-border/60 bg-elevated/40 p-4">
          <div className="flex items-center justify-between">
            <label htmlFor="rdcf-terminal-slider" className="text-body font-medium text-text-primary">Perpetual Growth (g)</label>
            <span className="text-body font-bold text-accent tabular-nums">{terminalGrowth.toFixed(1)}%</span>
          </div>
          <p className="text-caption text-text-secondary">Long-term terminal GDP growth rate.</p>
          <input
            id="rdcf-terminal-slider"
            type="range"
            min="3.0"
            max="7.0"
            step="0.5"
            value={terminalGrowth}
            onChange={(e) => setTerminalGrowth(parseFloat(e.target.value))}
            className="accent-accent cursor-pointer mt-2"
          />
        </div>
      </div>

      {/* Output Verdict Card */}
      <div className="bg-elevated/80 rounded-xl p-5 border border-border/80 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex flex-col">
          <span className="text-label uppercase text-text-secondary">Market Implied 10-Year EPS CAGR</span>
          <span className="text-3xl font-display font-bold text-accent tabular-nums mt-1">
            {formatPercent(impliedCagr)} / year
          </span>
          <p className="text-caption text-text-secondary mt-1 max-w-xl">
            {valuationVerdict.detail}
          </p>
        </div>

        <div className="flex flex-col shrink-0 sm:items-end">
          <span className="text-label uppercase text-text-secondary">Current P/E Multiple</span>
          <span className="text-2xl font-bold text-text-primary tabular-nums mt-1">
            {(cmp / Math.max(1, eps)).toFixed(1)}x
          </span>
          <span className="text-caption text-text-secondary mt-0.5">Price ÷ Trailing EPS</span>
        </div>
      </div>
    </div>
  );
}
