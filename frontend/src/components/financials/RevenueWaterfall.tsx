"use client";

import { useState } from "react";
import type { AnnualPeriod } from "@/lib/types";

interface WaterfallItem {
  label: string;
  value: number; // in Cr
  type: "base" | "subtraction" | "subtotal" | "final";
  pctOfRevenue: number;
}

export function RevenueWaterfall({ annual }: { annual: AnnualPeriod[] }) {
  const validPeriods = annual?.filter((p) => p.revenue !== null && p.revenue > 0) ?? [];
  const latestFy = validPeriods.length > 0 ? validPeriods[validPeriods.length - 1].fiscal_year : "";
  const [selectedFy, setSelectedFy] = useState(latestFy);

  if (!annual || annual.length === 0 || validPeriods.length === 0) return null;

  const currentSelectedFy = selectedFy || latestFy;
  const period = validPeriods.find((p) => p.fiscal_year === currentSelectedFy) || validPeriods[validPeriods.length - 1];

  const rev = period.revenue ?? 0;
  const cor = period.cost_of_revenue ?? (period.gross_profit !== null && period.gross_profit !== undefined ? Math.max(0, rev - period.gross_profit) : 0);
  const gp = period.gross_profit ?? (cor > 0 ? Math.max(0, rev - cor) : rev);
  const op = period.operating_profit ?? (period.ebitda !== null && period.ebitda !== undefined ? period.ebitda : gp);
  const opex = Math.max(0, gp - op);
  const da = period.depreciation_amortization ?? 0;
  const ebit = op - da;
  const intExp = period.interest_expense ?? 0;
  const taxExp = period.income_tax_expense ?? 0;
  const np = period.net_profit ?? (ebit - intExp - taxExp);

  const items: WaterfallItem[] = [
    { label: "Gross Revenue", value: rev, type: "base", pctOfRevenue: 100.0 },
    { label: "Cost of Goods", value: -cor, type: "subtraction", pctOfRevenue: rev > 0 ? (cor / rev) * 100 : 0 },
    { label: "Gross Profit", value: gp, type: "subtotal", pctOfRevenue: rev > 0 ? (gp / rev) * 100 : 0 },
    { label: "OpEx (S&A)", value: -opex, type: "subtraction", pctOfRevenue: rev > 0 ? (opex / rev) * 100 : 0 },
    { label: "Operating Profit", value: op, type: "subtotal", pctOfRevenue: rev > 0 ? (op / rev) * 100 : 0 },
    { label: "D&A", value: -da, type: "subtraction", pctOfRevenue: rev > 0 ? (da / rev) * 100 : 0 },
    { label: "EBIT", value: ebit, type: "subtotal", pctOfRevenue: rev > 0 ? (ebit / rev) * 100 : 0 },
    { label: "Interest & Tax", value: -(intExp + taxExp), type: "subtraction", pctOfRevenue: rev > 0 ? ((intExp + taxExp) / rev) * 100 : 0 },
    { label: "Net Profit", value: np, type: "final", pctOfRevenue: rev > 0 ? (np / rev) * 100 : 0 },
  ];

  const maxVal = Math.max(...items.map((i) => Math.abs(i.value)), rev);

  return (
    <div className="rounded-xl border border-border bg-surface p-5 flex flex-col gap-4 shadow-sm" data-testid="revenue-waterfall">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/50 pb-3">
        <div>
          <h3 className="text-sm font-bold text-text-primary tracking-tight">
            Revenue to Net Profit Flow (Waterfall Breakdown)
          </h3>
          <p className="text-xs text-text-secondary mt-0.5">
            Step-by-step visual cascade of cost absorption and operating margin retention
          </p>
        </div>

        {/* Fiscal Year Selector */}
        <div className="flex items-center gap-1 bg-surface-muted/30 p-1 rounded-lg border border-border">
          {validPeriods.slice(-4).map((p) => {
            const isSelected = p.fiscal_year === selectedFy;
            return (
              <button
                key={p.fiscal_year}
                type="button"
                onClick={() => setSelectedFy(p.fiscal_year)}
                className={`rounded px-2.5 py-0.5 text-xs font-semibold uppercase transition-all ${
                  isSelected
                    ? "bg-elevated text-accent font-bold shadow-sm"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                {p.fiscal_year}
              </button>
            );
          })}
        </div>
      </div>

      {/* Visual Waterfall Bars */}
      <div className="grid grid-cols-1 md:grid-cols-9 gap-2 pt-2">
        {items.map((item, idx) => {
          const isNegative = item.value < 0;
          const heightPct = Math.max(12, (Math.abs(item.value) / maxVal) * 100);

          return (
            <div key={idx} className="flex flex-col items-center gap-1.5 text-center">
              <span className="text-[10px] font-mono font-bold text-text-primary">
                {isNegative ? `-₹${Math.abs(Math.round(item.value)).toLocaleString()}` : `₹${Math.round(item.value).toLocaleString()}`}
              </span>

              {/* Bar Container */}
              <div className="w-full h-32 bg-surface-muted/20 rounded-md p-1 flex flex-col justify-end items-center relative overflow-hidden">
                <div
                  style={{ height: `${heightPct}%` }}
                  className={`w-full rounded-sm transition-all duration-300 ${
                    item.type === "base"
                      ? "bg-info/80 border border-info"
                      : item.type === "final"
                        ? "bg-gain/90 border border-gain"
                        : item.type === "subtotal"
                          ? "bg-series-2/70 border border-series-2"
                          : "bg-loss/70 border border-loss"
                  }`}
                />
              </div>

              <span className="text-[11px] font-medium text-text-secondary line-clamp-1">
                {item.label}
              </span>
              <span className="text-[10px] font-mono text-text-secondary/70">
                {item.pctOfRevenue.toFixed(1)}% rev
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
