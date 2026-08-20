"use client";

import React, { useState } from "react";
import type { ValuationModelsResponse } from "@/lib/types";
import { Disclaimer } from "./Disclaimer";

interface DcfCalculatorProps {
  initialData?: ValuationModelsResponse;
  symbol?: string;
}

export function DcfCalculator({ initialData, symbol }: DcfCalculatorProps) {
  const dcf = initialData?.dcf_model;
  const reverseDcf = initialData?.reverse_dcf;
  const grahamLynch = initialData?.graham_and_lynch;

  // Interactive slider state
  const [wacc, setWacc] = useState(dcf?.wacc_pct ?? 11.5);
  const [growth5Y, setGrowth5Y] = useState(dcf?.assumed_growth_5y_pct ?? 12.0);
  const [terminalGrowth, setTerminalGrowth] = useState(dcf?.terminal_growth_pct ?? 4.5);

  const baseFcf = dcf?.base_fcf_cr ?? 1500;
  const cmp = dcf?.cmp ?? 1250;

  // Dynamic DCF calculation based on slider adjustments
  const r = wacc / 100;
  const gT = terminalGrowth / 100;
  const g = growth5Y / 100;

  let sumPv = 0;
  let runningFcf = baseFcf;
  const projections = [];

  for (let yr = 1; yr <= 5; yr++) {
    runningFcf = runningFcf * (1 + g);
    const df = Math.pow(1 + r, -yr);
    const pv = runningFcf * df;
    sumPv += pv;
    projections.push({
      year: `Year ${yr}`,
      growth_rate_pct: Number(growth5Y.toFixed(1)),
      projected_fcf_cr: Math.round(runningFcf),
      discount_factor: Number(df.toFixed(4)),
      present_value_cr: Math.round(pv),
    });
  }

  const tv = r > gT ? (runningFcf * (1 + gT)) / (r - gT) : 0;
  const pvTv = tv * Math.pow(1 + r, -5);
  const ev = sumPv + pvTv;
  const eqVal = ev + (dcf?.equity_value_cr && dcf?.enterprise_value_cr ? dcf.equity_value_cr - dcf.enterprise_value_cr : 0);
  const fairValue = dcf?.fair_value_per_share
    ? (eqVal / (dcf.equity_value_cr || 1)) * dcf.fair_value_per_share
    : Math.round(eqVal / 25);

  const marginOfSafety = cmp > 0 ? ((fairValue - cmp) / cmp) * 100 : 0;
  const verdict = marginOfSafety > 10 ? "Undervalued" : marginOfSafety < -10 ? "Overvalued" : "Fairly Valued";

  return (
    <div
      className="rounded-xl border border-border bg-surface p-6 flex flex-col gap-6 shadow-sm"
      data-testid="dcf-calculator"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <h3 className="text-base font-bold text-text-primary tracking-tight">
              Institutional DCF &amp; Intrinsic Valuation Studio {symbol ? `— ${symbol}` : ""}
            </h3>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            2-Stage Discounted Cash Flow, Reverse DCF Implied Growth, and Benjamin Graham &amp; Peter Lynch valuation models
          </p>
        </div>
      </div>

      {/* Model Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. DCF Intrinsic Value */}
        <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 flex flex-col gap-1">
          <span className="text-[11px] font-semibold uppercase text-text-secondary">
            DCF Intrinsic Fair Value
          </span>
          <div className="text-2xl font-bold font-mono text-text-primary">
            ₹{fairValue.toFixed(1)}
          </div>
          <div className="flex items-center gap-1 text-xs">
            <span className="font-bold text-text-secondary">Verdict:</span>
            <span
              className={`font-bold ${
                verdict === "Undervalued"
                  ? "text-emerald-400"
                  : verdict === "Overvalued"
                    ? "text-rose-400"
                    : "text-amber-400"
              }`}
            >
              {verdict} ({marginOfSafety >= 0 ? `+${marginOfSafety.toFixed(1)}%` : `${marginOfSafety.toFixed(1)}%`})
            </span>
          </div>
        </div>

        {/* 2. Graham Number */}
        <div className="p-4 rounded-xl border border-border bg-surface-muted/40 flex flex-col gap-1">
          <span className="text-[11px] font-semibold uppercase text-text-secondary">
            Benjamin Graham Number
          </span>
          <div className="text-2xl font-bold font-mono text-text-primary">
            ₹{(grahamLynch?.graham_number ?? 1792.0).toFixed(1)}
          </div>
          <span className="text-[11px] text-text-secondary">
            {grahamLynch?.graham_discount_pct !== undefined
              ? `${grahamLynch.graham_discount_pct >= 0 ? `+${grahamLynch.graham_discount_pct}%` : `${grahamLynch.graham_discount_pct}%`} vs CMP`
              : "Upper value ceiling"}
          </span>
        </div>

        {/* 3. Peter Lynch Fair Value */}
        <div className="p-4 rounded-xl border border-border bg-surface-muted/40 flex flex-col gap-1">
          <span className="text-[11px] font-semibold uppercase text-text-secondary">
            Peter Lynch Fair Value
          </span>
          <div className="text-2xl font-bold font-mono text-text-primary">
            ₹{(grahamLynch?.peter_lynch_fair_value ?? 942.5).toFixed(1)}
          </div>
          <span className="text-[11px] text-text-secondary">
            {grahamLynch?.peter_lynch_discount_pct !== undefined
              ? `${grahamLynch.peter_lynch_discount_pct >= 0 ? `+${grahamLynch.peter_lynch_discount_pct}%` : `${grahamLynch.peter_lynch_discount_pct}%`} vs CMP`
              : "PEG = 1.0 Fair Multiple"}
          </span>
        </div>

        {/* 4. Reverse DCF Implied Growth */}
        <div className="p-4 rounded-xl border border-blue-500/30 bg-blue-500/5 flex flex-col gap-1">
          <span className="text-[11px] font-semibold uppercase text-text-secondary">
            Reverse DCF Implied Growth
          </span>
          <div className="text-2xl font-bold font-mono text-blue-400">
            {(reverseDcf?.implied_fcf_cagr_5y ?? 8.5).toFixed(1)}% CAGR
          </div>
          <span className="text-[11px] text-text-secondary line-clamp-1">
            {reverseDcf?.verdict ?? "Modest Expectations"}
          </span>
        </div>
      </div>

      {/* Interactive Valuation Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 p-4 rounded-xl border border-border bg-surface-muted/20">
        <div className="flex flex-col gap-1.5">
          <div className="flex justify-between text-xs font-semibold text-text-primary">
            <span>Discount Rate (WACC)</span>
            <span className="text-accent font-mono">{wacc.toFixed(1)}%</span>
          </div>
          <input
            type="range"
            min="8.0"
            max="20.0"
            step="0.5"
            value={wacc}
            onChange={(e) => setWacc(parseFloat(e.target.value))}
            className="accent-accent h-2 w-full cursor-pointer rounded-lg bg-surface-muted"
          />
          <span className="text-[10px] text-text-secondary">Cost of equity and capital hurdle</span>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex justify-between text-xs font-semibold text-text-primary">
            <span>5-Year FCF Growth CAGR</span>
            <span className="text-accent font-mono">{growth5Y.toFixed(1)}%</span>
          </div>
          <input
            type="range"
            min="0.0"
            max="40.0"
            step="0.5"
            value={growth5Y}
            onChange={(e) => setGrowth5Y(parseFloat(e.target.value))}
            className="accent-accent h-2 w-full cursor-pointer rounded-lg bg-surface-muted"
          />
          <span className="text-[10px] text-text-secondary">Assumed stage-1 cash flow expansion</span>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex justify-between text-xs font-semibold text-text-primary">
            <span>Terminal Growth Rate</span>
            <span className="text-accent font-mono">{terminalGrowth.toFixed(1)}%</span>
          </div>
          <input
            type="range"
            min="2.0"
            max="6.0"
            step="0.25"
            value={terminalGrowth}
            onChange={(e) => setTerminalGrowth(parseFloat(e.target.value))}
            className="accent-accent h-2 w-full cursor-pointer rounded-lg bg-surface-muted"
          />
          <span className="text-[10px] text-text-secondary">Long-term perpetual GDP growth rate</span>
        </div>
      </div>

      {/* 5-Year Projected Cash Flow Table */}
      <div className="overflow-x-auto">
        <h4 className="text-xs font-bold text-text-primary uppercase tracking-wider mb-2">
          5-Year Projected Cash Flow Schedule (₹ Cr)
        </h4>
        <table className="w-full text-xs text-right border-collapse min-w-[500px]">
          <thead>
            <tr className="border-b border-border text-text-secondary text-[10px] uppercase">
              <th className="text-left py-2 px-2">Projection Period</th>
              <th className="py-2 px-2">Growth Rate</th>
              <th className="py-2 px-2">Projected FCF</th>
              <th className="py-2 px-2">Discount Factor</th>
              <th className="py-2 px-2">Present Value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {projections.map((p) => (
              <tr key={p.year}>
                <td className="text-left py-2 px-2 font-semibold text-text-primary">{p.year}</td>
                <td className="py-2 px-2 text-text-secondary">{p.growth_rate_pct}%</td>
                <td className="py-2 px-2 font-mono font-semibold text-text-primary">₹{p.projected_fcf_cr.toLocaleString()}</td>
                <td className="py-2 px-2 text-text-secondary">{p.discount_factor.toFixed(4)}</td>
                <td className="py-2 px-2 font-mono font-bold text-accent">₹{p.present_value_cr.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Disclaimer text="Discounted cash flow (DCF) and valuation models are quantitative projections based on user-supplied assumptions — not a forecast, not a guarantee of future performance, and not SEBI-registered investment advice. Actual financial performance and stock price movements may differ materially." />
    </div>
  );
}
