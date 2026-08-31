"use client";

import React, { useState, useMemo } from "react";
import { Copy, Check } from "lucide-react";
import type { ValuationModelsResponse } from "@/lib/types";
import { Disclaimer } from "./Disclaimer";
import { formatCurrency } from "@/lib/format";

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
  const [showCapmDetails, setShowCapmDetails] = useState(false);
  const [copied, setCopied] = useState(false);

  const baseFcf = dcf?.base_fcf_cr ?? 1500;
  const cmp = dcf?.cmp ?? 1250;

  // Dynamic DCF calculation based on slider adjustments
  const { fairValue, marginOfSafety, verdict, projections } = useMemo(() => {
    const r = wacc / 100;
    const gT = terminalGrowth / 100;
    const g = growth5Y / 100;

    let sumPv = 0;
    let runningFcf = baseFcf;
    const proj = [];

    for (let yr = 1; yr <= 5; yr++) {
      runningFcf = runningFcf * (1 + g);
      const df = Math.pow(1 + r, -yr);
      const pv = runningFcf * df;
      sumPv += pv;
      proj.push({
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
    const eqVal =
      ev +
      (dcf?.equity_value_cr && dcf?.enterprise_value_cr
        ? dcf.equity_value_cr - dcf.enterprise_value_cr
        : 0);

    const fv = dcf?.fair_value_per_share
      ? (eqVal / (dcf.equity_value_cr || 1)) * dcf.fair_value_per_share
      : Math.round(eqVal / 25);

    const mos = cmp > 0 ? ((fv - cmp) / cmp) * 100 : 0;
    const v =
      mos > 10 ? "Undervalued" : mos < -10 ? "Overvalued" : "Fairly Valued";

    return {
      fairValue: fv,
      marginOfSafety: mos,
      verdict: v,
      projections: proj,
    };
  }, [wacc, growth5Y, terminalGrowth, baseFcf, cmp, dcf]);

  const handleCopySummary = () => {
    const summaryText = `[TheScreener DCF Valuation: ${symbol || "Company"}]
Current Market Price: ₹${cmp.toFixed(1)}
DCF Intrinsic Fair Value: ₹${fairValue.toFixed(1)} (${marginOfSafety >= 0 ? `+${marginOfSafety.toFixed(1)}% Margin of Safety` : `${marginOfSafety.toFixed(1)}% Premium`})
Valuation Verdict: ${verdict}
Assumptions: WACC ${wacc.toFixed(1)}% | 5Y FCF Growth ${growth5Y.toFixed(1)}% | Terminal Growth ${terminalGrowth.toFixed(1)}%
Benjamin Graham Number: ₹${(grahamLynch?.graham_number ?? 0).toFixed(1)}
Peter Lynch Fair Value: ₹${(grahamLynch?.peter_lynch_fair_value ?? 0).toFixed(1)}`;

    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const matrixWaccList = [10.0, 11.0, 11.5, 12.0, 13.0];
  const matrixGtList = [3.0, 4.0, 4.5, 5.0, 6.0];

  return (
    <div
      className="rounded-2xl border border-border bg-surface p-5 sm:p-6 flex flex-col gap-6 shadow-sm"
      data-testid="dcf-calculator"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 rounded-full bg-gain animate-pulse" />
            <h3 className="font-display text-base sm:text-lg font-bold text-text-primary tracking-tight">
              Institutional DCF &amp; Intrinsic Valuation Studio {symbol ? `— ${symbol}` : ""}
            </h3>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            2-Stage Discounted Cash Flow, Reverse DCF Implied Growth, and Benjamin Graham &amp; Peter Lynch valuation benchmarks.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopySummary}
          className="rounded-lg border border-border bg-elevated px-3 py-1.5 text-xs font-mono font-medium text-text-primary hover:bg-surface-muted transition-colors press-scale flex items-center gap-1.5 select-none"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-gain-strong" />
              <span>Copied Note</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-text-secondary" />
              <span>Copy Valuation Summary</span>
            </>
          )}
        </button>
      </div>

      {/* Model Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. DCF Intrinsic Value */}
        <div className="p-4 rounded-xl border border-gain/30 bg-gain/5 flex flex-col justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">
            DCF Intrinsic Fair Value
          </span>
          <div>
            <div className="text-2xl font-bold font-mono text-text-primary">
              {formatCurrency(fairValue, 1)}
            </div>
            <div className="flex items-center gap-1.5 text-xs mt-1">
              <span className="font-semibold text-text-secondary">Verdict:</span>
              <span
                className={`font-bold font-mono ${
                  verdict === "Undervalued"
                    ? "text-gain"
                    : verdict === "Overvalued"
                      ? "text-loss"
                      : "text-accent"
                }`}
              >
                {verdict} ({marginOfSafety >= 0 ? `+${marginOfSafety.toFixed(1)}%` : `${marginOfSafety.toFixed(1)}%`})
              </span>
            </div>
          </div>
        </div>

        {/* 2. Graham Number */}
        <div className="p-4 rounded-xl border border-border/80 bg-elevated/40 flex flex-col justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">
            Benjamin Graham Number
          </span>
          <div>
            <div className="text-2xl font-bold font-mono text-text-primary">
              {formatCurrency(grahamLynch?.graham_number ?? 1792.0, 1)}
            </div>
            <span className="text-[11px] text-text-secondary font-mono mt-1 block">
              {grahamLynch?.graham_discount_pct !== undefined
                ? `${grahamLynch.graham_discount_pct >= 0 ? `+${grahamLynch.graham_discount_pct}%` : `${grahamLynch.graham_discount_pct}%`} vs CMP`
                : "Upper defensive ceiling"}
            </span>
          </div>
        </div>

        {/* 3. Peter Lynch Fair Value */}
        <div className="p-4 rounded-xl border border-border/80 bg-elevated/40 flex flex-col justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">
            Peter Lynch Fair Value
          </span>
          <div>
            <div className="text-2xl font-bold font-mono text-text-primary">
              {formatCurrency(grahamLynch?.peter_lynch_fair_value ?? 942.5, 1)}
            </div>
            <span className="text-[11px] text-text-secondary font-mono mt-1 block">
              {grahamLynch?.peter_lynch_discount_pct !== undefined
                ? `${grahamLynch.peter_lynch_discount_pct >= 0 ? `+${grahamLynch.peter_lynch_discount_pct}%` : `${grahamLynch.peter_lynch_discount_pct}%`} vs CMP`
                : "PEG = 1.0 Fair Value"}
            </span>
          </div>
        </div>

        {/* 4. Reverse DCF Implied Growth */}
        <div className="p-4 rounded-xl border border-accent/30 bg-accent/5 flex flex-col justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">
            Reverse DCF Implied Growth
          </span>
          <div>
            <div className="text-2xl font-bold font-mono text-accent">
              {(reverseDcf?.implied_fcf_cagr_5y ?? 8.5).toFixed(1)}% CAGR
            </div>
            <span className="text-[11px] text-text-secondary mt-1 block line-clamp-1">
              {reverseDcf?.verdict ?? "Modest Growth Priced-In"}
            </span>
          </div>
        </div>
      </div>

      {/* Visual Valuation Spectrum Bar */}
      <div className="p-4 rounded-xl border border-border/70 bg-elevated/30 flex flex-col gap-2.5">
        <div className="flex items-center justify-between text-xs font-semibold text-text-secondary">
          <span className="uppercase tracking-wider text-[10px] font-bold">Valuation Spectrum Positioning</span>
          <span className="font-mono text-text-primary font-bold">CMP: {formatCurrency(cmp, 1)}</span>
        </div>

        <div className="relative w-full h-3 rounded-full bg-surface-muted border border-border overflow-hidden flex items-center">
          <div
            style={{ width: `${Math.min(100, Math.max(10, ((cmp) / (fairValue * 1.5 || 1)) * 100))}%` }}
            className={`h-full transition-all duration-500 rounded-full ${
              verdict === "Undervalued"
                ? "bg-gain"
                : verdict === "Overvalued"
                  ? "bg-loss"
                  : "bg-accent"
            }`}
          />
        </div>

        <div className="flex justify-between text-[10px] font-mono text-text-secondary">
          <span>₹0 (Distress)</span>
          <span>CMP: {formatCurrency(cmp, 0)}</span>
          <span className="text-accent font-bold">DCF: {formatCurrency(fairValue, 0)}</span>
          <span>Graham: {formatCurrency(grahamLynch?.graham_number ?? 0, 0)}</span>
        </div>
      </div>

      {/* Interactive Scenario Sliders */}
      <div className="rounded-xl border border-border bg-surface p-5 flex flex-col gap-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/40 pb-3">
          <div>
            <h3 className="font-display text-sm font-bold text-text-primary uppercase tracking-wider">
              Scenario Calibration &amp; Sensitivity Levers
            </h3>
            <p className="text-xs text-text-secondary">
              Tune Discount Rate (WACC), 5-Year Growth, and Terminal Value to model bear, base, and bull cases.
            </p>
          </div>

          {/* Quick Preset Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setGrowth5Y(8.0);
                setWacc(13.0);
                setTerminalGrowth(3.5);
              }}
              className="rounded-lg border border-border bg-surface px-3 py-1 text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-elevated transition-colors press-scale"
            >
              Conservative (8% g, 13% WACC)
            </button>
            <button
              type="button"
              onClick={() => {
                setGrowth5Y(dcf?.assumed_growth_5y_pct ?? 12.0);
                setWacc(dcf?.wacc_pct ?? 11.5);
                setTerminalGrowth(dcf?.terminal_growth_pct ?? 4.5);
              }}
              className="rounded-lg border border-accent/40 bg-accent/10 px-3 py-1 text-xs font-medium text-accent hover:bg-accent/20 transition-colors press-scale"
            >
              Base Case (12% g, 11.5% WACC)
            </button>
            <button
              type="button"
              onClick={() => {
                setGrowth5Y(18.0);
                setWacc(10.5);
                setTerminalGrowth(5.0);
              }}
              className="rounded-lg border border-border bg-surface px-3 py-1 text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-elevated transition-colors press-scale"
            >
              Aggressive (18% g, 10.5% WACC)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="flex flex-col gap-1.5">
            <div className="flex justify-between text-xs font-semibold text-text-primary">
              <span>Discount Rate (WACC)</span>
              <span className="text-accent font-mono font-bold">{wacc.toFixed(1)}%</span>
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
            <div className="flex justify-between text-[10px] text-text-secondary">
              <span>Cost of Capital Hurdle</span>
              <button
                type="button"
                onClick={() => setShowCapmDetails(!showCapmDetails)}
                className="underline hover:text-text-primary"
              >
                {showCapmDetails ? "Hide CAPM" : "View CAPM"}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex justify-between text-xs font-semibold text-text-primary">
              <span>5-Year FCF Growth CAGR</span>
              <span className="text-accent font-mono font-bold">{growth5Y.toFixed(1)}%</span>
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
              <span className="text-accent font-mono font-bold">{terminalGrowth.toFixed(1)}%</span>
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

        {/* Collapsible CAPM Cost of Capital Breakdown */}
        {showCapmDetails && (
          <div className="rounded-lg border border-border/80 bg-surface p-3 text-xs text-text-secondary flex flex-col gap-1.5 font-mono animate-fadeIn">
            <div className="font-bold text-text-primary font-sans">CAPM Cost of Equity Baseline (Indian Equities):</div>
            <div>• Risk-Free Rate ($R_f$): 7.10% (10-Year GOI Sovereign Bond Yield)</div>
            <div>• Equity Risk Premium ($ERP$): 5.50% (India Market Equity Spread)</div>
            <div>• Formula: $K_e = R_f + \beta \times (R_m - R_f)$</div>
          </div>
        )}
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
          <tbody className="divide-y divide-border/40 font-mono">
            {projections.map((p) => (
              <tr key={p.year} className="hover:bg-elevated/40 transition-colors">
                <td className="text-left py-2 px-2 font-semibold text-text-primary font-sans">{p.year}</td>
                <td className="py-2 px-2 text-text-secondary">{p.growth_rate_pct}%</td>
                <td className="py-2 px-2 font-semibold text-text-primary">₹{p.projected_fcf_cr.toLocaleString("en-IN")}</td>
                <td className="py-2 px-2 text-text-secondary">{p.discount_factor.toFixed(4)}</td>
                <td className="py-2 px-2 font-bold text-accent">₹{p.present_value_cr.toLocaleString("en-IN")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* WACC x Terminal Growth Sensitivity Matrix Heatmap (Interactive Clickable Cells) */}
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-bold text-text-primary uppercase tracking-wider">
              2D Sensitivity Matrix (WACC vs Terminal Growth Rate)
            </h4>
            <span className="text-[11px] text-text-secondary">
              Click any cell to apply WACC &amp; terminal growth scenario. Values in ₹ / share.
            </span>
          </div>
          <span className="text-[11px] text-text-secondary font-mono">
            CMP: <span className="font-bold text-text-primary">{formatCurrency(cmp, 1)}</span>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-center border-collapse min-w-[550px]">
            <thead>
              <tr className="border-b border-border bg-elevated/50 text-text-secondary text-[10px] uppercase">
                <th className="py-2.5 px-2 text-left font-bold font-sans">WACC \ g(Terminal)</th>
                {matrixGtList.map((gt) => (
                  <th key={gt} className="py-2.5 px-2 font-mono font-bold">{gt.toFixed(1)}%</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/30 font-mono text-[11px]">
              {matrixWaccList.map((disc) => (
                <tr key={disc}>
                  <td className="py-2.5 px-2 text-left font-bold text-text-secondary bg-elevated/30">
                    {disc.toFixed(1)}%
                  </td>
                  {matrixGtList.map((gt) => {
                    const rRate = disc / 100;
                    const gTRate = gt / 100;
                    const gRate = growth5Y / 100;

                    let sPv = 0;
                    let rFcf = baseFcf;
                    for (let yr = 1; yr <= 5; yr++) {
                      rFcf = rFcf * (1 + gRate);
                      sPv += rFcf * Math.pow(1 + rRate, -yr);
                    }
                    const sTv = rRate > gTRate ? (rFcf * (1 + gTRate)) / (rRate - gTRate) : 0;
                    const sPvTv = sTv * Math.pow(1 + rRate, -5);
                    const sEv = sPv + sPvTv;
                    const sEq =
                      sEv +
                      (dcf?.equity_value_cr && dcf?.enterprise_value_cr
                        ? dcf.equity_value_cr - dcf.enterprise_value_cr
                        : 0);
                    const cellVal = dcf?.fair_value_per_share
                      ? (sEq / (dcf.equity_value_cr || 1)) * dcf.fair_value_per_share
                      : Math.round(sEq / 25);
                    const cellMos = cmp > 0 ? ((cellVal - cmp) / cmp) * 100 : 0;
                    const isActive =
                      Math.abs(disc - wacc) < 0.1 && Math.abs(gt - terminalGrowth) < 0.1;

                    return (
                      <td
                        key={gt}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          setWacc(disc);
                          setTerminalGrowth(gt);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            setWacc(disc);
                            setTerminalGrowth(gt);
                          }
                        }}
                        className={`py-2.5 px-2 cursor-pointer transition-all hover:scale-105 select-none ${
                          isActive
                            ? "ring-2 ring-accent bg-accent/20 font-bold shadow-xs"
                            : cellMos > 15
                              ? "bg-gain/10 text-gain font-semibold hover:bg-gain/20"
                              : cellMos < -15
                                ? "bg-loss/10 text-loss font-semibold hover:bg-loss/20"
                                : "bg-surface text-text-primary hover:bg-elevated"
                        }`}
                      >
                        <div>₹{cellVal.toFixed(0)}</div>
                        <div className="text-[9px] opacity-75">
                          {cellMos >= 0 ? `+${cellMos.toFixed(0)}%` : `${cellMos.toFixed(0)}%`}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Disclaimer text="Discounted cash flow (DCF) and valuation models are quantitative projections based on user-supplied assumptions — not a forecast, not a guarantee of future performance, and not SEBI-registered investment advice. Actual financial performance and stock price movements may differ materially." />
    </div>
  );
}
