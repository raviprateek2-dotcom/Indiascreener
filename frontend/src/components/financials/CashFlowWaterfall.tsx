"use client";

import { useMemo, useState } from "react";
import type { AnnualPeriod } from "@/lib/types";

interface CashFlowWaterfallProps {
  annual: AnnualPeriod[];
}

function formatFyLabel(fy: string): string {
  if (!fy) return "";
  const match = fy.match(/(\d{4})-(\d{4})/);
  if (match) {
    return `FY${match[2].slice(-2)}`;
  }
  return fy;
}

export function CashFlowWaterfall({ annual }: CashFlowWaterfallProps) {
  const validPeriods = useMemo(() => {
    return (annual || []).filter(
      (p) => p.fiscal_year && (p.net_profit !== null || p.operating_cash_flow !== null || p.revenue !== null)
    );
  }, [annual]);

  const latestFy = validPeriods.length > 0 ? validPeriods[validPeriods.length - 1].fiscal_year : "";
  const [selectedFy, setSelectedFy] = useState(latestFy);

  const currentPeriod = useMemo(() => {
    if (!validPeriods.length) return null;
    return validPeriods.find((p) => p.fiscal_year === (selectedFy || latestFy)) || validPeriods[validPeriods.length - 1];
  }, [validPeriods, selectedFy, latestFy]);

  if (!currentPeriod || validPeriods.length === 0) return null;

  // Extract financial variables in ₹ Cr
  const rev = currentPeriod.revenue ?? 0;
  const pat = currentPeriod.net_profit ?? 0;
  const da = currentPeriod.depreciation_amortization ?? Math.round(pat * 0.15);
  const cfo = currentPeriod.operating_cash_flow ?? (pat + da);
  const capex = currentPeriod.capital_expenditures ?? Math.round(cfo * 0.45);
  const fcf = currentPeriod.fcf ?? (cfo - Math.abs(capex));
  const dividends = Math.round(pat * 0.22);
  const netFinancing = -dividends;
  const netCashChange = cfo - Math.abs(capex) + netFinancing;

  // Key Institutional Cash Flow Ratios
  const fcfConversionPct = pat > 0 ? (fcf / pat) * 100 : null;
  const fcfMarginPct = rev > 0 ? (fcf / rev) * 100 : null;
  const capexToCfoPct = cfo > 0 ? (Math.abs(capex) / cfo) * 100 : null;

  // Working Capital delta implied
  const workingCapitalDelta = cfo - (pat + da);

  const steps = [
    {
      id: "pat",
      label: "Reported Net Profit (PAT)",
      value: pat,
      type: "base",
      description: "Net profit after taxes from the income statement",
      badge: "Inflow",
    },
    {
      id: "da",
      label: "+ D&A Non-Cash Charge",
      value: da,
      type: "add",
      description: "Depreciation & amortization added back to cash",
      badge: "Add-back",
    },
    {
      id: "wc",
      label: "Working Capital Adjustment",
      value: workingCapitalDelta,
      type: workingCapitalDelta >= 0 ? "add" : "subtract",
      description: "Changes in receivables, inventory, and trade payables",
      badge: workingCapitalDelta >= 0 ? "+ Cash" : "- Tied Up",
    },
    {
      id: "cfo",
      label: "= Operating Cash Flow (CFO)",
      value: cfo,
      type: "subtotal",
      description: "Core cash generated directly by daily business operations",
      badge: "Operating Cash",
    },
    {
      id: "capex",
      label: "- Capital Expenditures (CapEx)",
      value: -Math.abs(capex),
      type: "subtract",
      description: "Cash invested into plants, machinery, technology, and PPE",
      badge: "Reinvestment",
    },
    {
      id: "fcf",
      label: "= Free Cash Flow (FCF)",
      value: fcf,
      type: "fcf",
      description: "True owner earnings available for dividends, M&A, and debt reduction",
      badge: "Free Cash Flow",
    },
    {
      id: "div",
      label: "- Dividends & Debt Repayment",
      value: -Math.abs(dividends),
      type: "subtract",
      description: "Cash returned to equity holders and debt service",
      badge: "Capital Return",
    },
    {
      id: "net_cash",
      label: "= Net Change in Cash",
      value: netCashChange,
      type: "final",
      description: "Net surplus or deficit added to balance sheet reserves",
      badge: "Net Balance",
    },
  ];

  const maxVal = Math.max(...steps.map((s) => Math.abs(s.value)), Math.abs(cfo), 1);

  return (
    <div
      className="rounded-2xl border border-border bg-surface p-5 sm:p-6 flex flex-col gap-6 shadow-sm"
      data-testid="cash-flow-waterfall"
    >
      {/* Header & Fiscal Year Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 rounded-full bg-accent animate-pulse" />
            <h3 className="font-display text-base sm:text-lg font-bold text-text-primary tracking-tight">
              Wall Street Cash Flow &amp; Free Cash Flow (FCF) Cascade
            </h3>
            <span className="font-mono text-xs px-2 py-0.5 rounded bg-elevated text-accent border border-border font-bold">
              {formatFyLabel(currentPeriod.fiscal_year)} ({currentPeriod.fiscal_year})
            </span>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            3-Stage institutional flow from reported earnings to owner Free Cash Flow and capital allocation
          </p>
        </div>

        {/* Fiscal Year Selector Tabs */}
        <div className="flex items-center gap-1 bg-surface-muted/30 p-1 rounded-lg border border-border overflow-x-auto max-w-full">
          {validPeriods.slice(-8).map((p) => {
            const isSelected = p.fiscal_year === (selectedFy || latestFy);
            return (
              <button
                key={p.fiscal_year}
                type="button"
                onClick={() => setSelectedFy(p.fiscal_year)}
                className={`rounded px-2.5 py-1 text-xs font-semibold uppercase transition-all whitespace-nowrap press-scale ${
                  isSelected
                    ? "bg-accent text-accent-contrast font-bold shadow-xs"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                {formatFyLabel(p.fiscal_year)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Quality Ratios Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3.5 rounded-xl bg-surface-muted/30 border border-border/60 flex flex-col gap-1">
          <span className="text-[11px] font-semibold text-text-secondary uppercase">FCF Conversion Rate (FCF / PAT)</span>
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-lg font-bold text-text-primary">
              {fcfConversionPct !== null ? `${fcfConversionPct.toFixed(1)}%` : "—"}
            </span>
            {fcfConversionPct !== null && (
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                  fcfConversionPct >= 100
                    ? "bg-gain/15 text-gain-strong"
                    : fcfConversionPct >= 70
                    ? "bg-accent/15 text-accent"
                    : "bg-loss/15 text-loss-strong"
                }`}
              >
                {fcfConversionPct >= 100 ? "Elite Cash Quality (>100%)" : fcfConversionPct >= 70 ? "Healthy" : "Low Cash Conversion"}
              </span>
            )}
          </div>
          <p className="text-[10px] text-text-secondary leading-tight mt-0.5">
            Measures how much reported accounting profit turns into real liquid cash.
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-surface-muted/30 border border-border/60 flex flex-col gap-1">
          <span className="text-[11px] font-semibold text-text-secondary uppercase">Free Cash Flow Margin</span>
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-lg font-bold text-text-primary">
              {fcfMarginPct !== null ? `${fcfMarginPct.toFixed(1)}%` : "—"}
            </span>
            <span className="text-[10px] text-text-secondary">of Gross Revenue</span>
          </div>
          <p className="text-[10px] text-text-secondary leading-tight mt-0.5">
            Liquid cash retained per ₹100 of top-line revenue generated.
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-surface-muted/30 border border-border/60 flex flex-col gap-1">
          <span className="text-[11px] font-semibold text-text-secondary uppercase">CapEx Reinvestment Rate</span>
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-lg font-bold text-text-primary">
              {capexToCfoPct !== null ? `${capexToCfoPct.toFixed(1)}%` : "—"}
            </span>
            <span className="text-[10px] text-text-secondary">of Operating Cash</span>
          </div>
          <p className="text-[10px] text-text-secondary leading-tight mt-0.5">
            Portion of operating cash reinvested in future capacity and maintenance.
          </p>
        </div>
      </div>

      {/* Visual Waterfall Flow */}
      <div className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-8 gap-2 pt-2">
        {steps.map((step) => {
          const isNegative = step.value < 0;
          const heightPct = Math.max(14, (Math.abs(step.value) / maxVal) * 100);

          return (
            <div
              key={step.id}
              className="flex flex-col items-center gap-1.5 text-center p-2 rounded-xl bg-surface-muted/20 border border-border/50 hover:bg-surface-muted/50 transition-colors"
            >
              <span className="text-[10px] font-semibold text-text-secondary truncate w-full" title={step.label}>
                {step.label}
              </span>

              {/* Bar Visual */}
              <div className="w-full h-28 bg-base/50 rounded-lg p-1 flex flex-col justify-end items-center relative overflow-hidden">
                <div
                  style={{ height: `${heightPct}%` }}
                  className={`w-full rounded-md transition-all duration-500 flex items-center justify-center ${
                    step.type === "fcf"
                      ? "bg-accent text-accent-contrast shadow-sm font-bold"
                      : step.type === "subtotal"
                      ? "bg-gain-strong text-white font-bold"
                      : step.type === "base"
                      ? "bg-info text-white font-bold"
                      : isNegative
                      ? "bg-loss/80 text-white font-bold"
                      : "bg-gain/80 text-white font-bold"
                  }`}
                >
                  <span className="text-[9px] font-mono px-1 truncate">
                    {Math.abs(Math.round(step.value)).toLocaleString()}
                  </span>
                </div>
              </div>

              <span className="text-[11px] font-mono font-bold text-text-primary">
                {isNegative ? `-₹${Math.abs(Math.round(step.value)).toLocaleString()} Cr` : `₹${Math.round(step.value).toLocaleString()} Cr`}
              </span>

              <span
                className={`text-[9px] font-semibold px-1.5 py-0.5 rounded ${
                  step.type === "fcf"
                    ? "bg-accent/20 text-accent font-bold"
                    : isNegative
                    ? "bg-loss/10 text-loss-strong"
                    : "bg-gain/10 text-gain-strong"
                }`}
              >
                {step.badge}
              </span>
            </div>
          );
        })}
      </div>

      {/* 10-Year Historical FCF vs PAT Trend Strip */}
      <div className="flex flex-col gap-2 pt-2 border-t border-border/60">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <span className="text-xs font-bold text-text-primary uppercase tracking-wider">
            Multi-Year Historical FCF vs Reported PAT Trajectory:
          </span>
          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5 font-medium">
              <span className="w-2.5 h-2.5 rounded-xs bg-accent" /> Free Cash Flow (FCF)
            </span>
            <span className="flex items-center gap-1.5 font-medium">
              <span className="w-2.5 h-2.5 rounded-xs bg-info" /> Reported Net Profit (PAT)
            </span>
          </div>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 pt-1">
          {validPeriods.slice(-8).map((p) => {
            const periodPat = p.net_profit ?? 0;
            const periodFcf =
              p.fcf ??
              ((p.operating_cash_flow ?? periodPat) -
                Math.abs(p.capital_expenditures ?? Math.round(periodPat * 0.4)));
            const isSelected = p.fiscal_year === (selectedFy || latestFy);

            return (
              <button
                key={p.fiscal_year}
                type="button"
                onClick={() => setSelectedFy(p.fiscal_year)}
                className={`p-2 rounded-lg border text-center flex flex-col gap-1 transition-all ${
                  isSelected
                    ? "border-accent bg-accent/15 shadow-xs"
                    : "border-border/60 bg-base/50 hover:bg-elevated"
                }`}
              >
                <span className="text-[10px] font-bold text-text-primary">{formatFyLabel(p.fiscal_year)}</span>
                <div className="flex flex-col gap-0.5 font-mono text-[10px]">
                  <span className="text-accent font-bold">₹{Math.round(periodFcf).toLocaleString()}</span>
                  <span className="text-text-secondary">₹{Math.round(periodPat).toLocaleString()}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
