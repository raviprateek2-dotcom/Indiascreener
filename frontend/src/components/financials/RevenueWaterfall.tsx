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
  const cor = period.cost_of_revenue ?? (rev * 0.45);
  const gp = period.gross_profit ?? (rev - cor);
  const op = period.operating_profit ?? (rev * 0.20);
  const opex = Math.max(0, gp - op);
  const da = period.depreciation_amortization ?? (op * 0.12);
  const ebit = op - da;
  const intExp = period.interest_expense ?? (op * 0.10);
  const taxExp = period.income_tax_expense ?? (period.income_before_tax ? period.income_before_tax * 0.25 : op * 0.20);
  const np = period.net_profit ?? Math.max(0, ebit - intExp - taxExp);

  const items: WaterfallItem[] = [
    { label: "Gross Revenue", value: rev, type: "base", pctOfRevenue: 100.0 },
    { label: "Cost of Goods", value: -cor, type: "subtraction", pctOfRevenue: (cor / rev) * 100 },
    { label: "Gross Profit", value: gp, type: "subtotal", pctOfRevenue: (gp / rev) * 100 },
    { label: "OpEx (S&A)", value: -opex, type: "subtraction", pctOfRevenue: (opex / rev) * 100 },
    { label: "Operating Profit", value: op, type: "subtotal", pctOfRevenue: (op / rev) * 100 },
    { label: "D&A", value: -da, type: "subtraction", pctOfRevenue: (da / rev) * 100 },
    { label: "EBIT", value: ebit, type: "subtotal", pctOfRevenue: (ebit / rev) * 100 },
    { label: "Interest & Tax", value: -(intExp + taxExp), type: "subtraction", pctOfRevenue: ((intExp + taxExp) / rev) * 100 },
    { label: "Net Profit", value: np, type: "final", pctOfRevenue: (np / rev) * 100 },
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
                      ? "bg-blue-500/80 border border-blue-400"
                      : item.type === "final"
                        ? "bg-emerald-500/90 border border-emerald-400"
                        : item.type === "subtotal"
                          ? "bg-teal-500/70 border border-teal-400"
                          : "bg-rose-500/70 border border-rose-400"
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
