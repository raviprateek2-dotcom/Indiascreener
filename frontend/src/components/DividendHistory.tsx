"use client";

import React, { useMemo } from "react";
import { formatCurrency, formatDate, EM_DASH } from "@/lib/format";
import type { DividendRecord } from "@/lib/types";

interface DividendHistoryProps {
  records: DividendRecord[];
  cmp?: number | null;
}

export function DividendHistory({ records = [], cmp }: DividendHistoryProps) {
  // Sort descending by ex_date
  const sortedRecords = useMemo(() => {
    if (!records || records.length === 0) return [];
    return [...records].sort((a, b) => b.ex_date.localeCompare(a.ex_date));
  }, [records]);

  // Aggregate annual DPS
  const annualSummary = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of sortedRecords) {
      const year = r.ex_date.slice(0, 4);
      const prev = map.get(year) || 0;
      map.set(year, prev + (r.amount_per_share || 0));
    }
    return Array.from(map.entries())
      .map(([year, totalDps]) => ({ year, totalDps }))
      .sort((a, b) => b.year.localeCompare(a.year));
  }, [sortedRecords]);

  // Total historical DPS & TTM DPS (latest year or 365 days)
  const totalHistoricalDps = useMemo(() => {
    return sortedRecords.reduce((acc, r) => acc + (r.amount_per_share || 0), 0);
  }, [sortedRecords]);

  const latestYearDps = annualSummary.length > 0 ? annualSummary[0].totalDps : 0;
  const currentYield = cmp && cmp > 0 && latestYearDps > 0 ? (latestYearDps / cmp) * 100 : null;

  // Max annual DPS for relative bar rendering
  const maxAnnualDps = Math.max(...annualSummary.map((a) => a.totalDps), 1);

  // 3-Year / 5-Year CAGR if enough history
  const dividendCagr = useMemo(() => {
    if (annualSummary.length >= 4) {
      const latest = annualSummary[0].totalDps;
      const base3Y = annualSummary[3].totalDps;
      if (base3Y > 0 && latest > 0) {
        const cagr3 = (Math.pow(latest / base3Y, 1 / 3) - 1) * 100;
        return { years: 3, cagr: cagr3 };
      }
    }
    return null;
  }, [annualSummary]);

  if (!records || records.length === 0) return null;

  const getTypeBadge = (typeStr: string | null) => {
    if (!typeStr) return <span className="text-text-secondary">{EM_DASH}</span>;
    const lower = typeStr.toLowerCase();
    if (lower.includes("special")) {
      return (
        <span className="rounded px-2 py-0.5 text-xs font-semibold bg-warning/15 text-warning border border-warning/30">
          Special
        </span>
      );
    }
    if (lower.includes("interim")) {
      return (
        <span className="rounded px-2 py-0.5 text-xs font-semibold bg-gain/10 text-gain border border-gain/30">
          Interim
        </span>
      );
    }
    if (lower.includes("final")) {
      return (
        <span className="rounded px-2 py-0.5 text-xs font-semibold bg-accent/15 text-accent border border-accent/30">
          Final
        </span>
      );
    }
    return <span className="text-xs text-text-secondary capitalize">{typeStr}</span>;
  };

  return (
    <section
      className="flex flex-col gap-6 rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-sm"
      aria-labelledby="div-hist-heading"
      data-testid="dividend-history-studio"
    >
      {/* Header & KPI Summary */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/70 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 rounded-full bg-gain" />
            <h3
              id="div-hist-heading"
              className="font-display text-base sm:text-lg font-bold text-text-primary tracking-tight"
            >
              Dividend Intelligence &amp; Capital Return History
            </h3>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            Historical cash payout track record across {sortedRecords.length} dividend distributions
          </p>
        </div>

        {/* Quick KPI Badges */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-lg border border-border bg-surface-muted/30 px-3 py-1.5">
            <span className="text-xs text-text-secondary">Latest Year DPS:</span>
            <span className="font-mono text-xs font-bold text-text-primary">
              {formatCurrency(latestYearDps)}
            </span>
          </div>

          {currentYield !== null && (
            <div className="flex items-center gap-1.5 rounded-lg border border-border bg-surface-muted/30 px-3 py-1.5">
              <span className="text-xs text-text-secondary">Yield on CMP:</span>
              <span className="font-mono text-xs font-bold text-gain">
                {currentYield.toFixed(2)}%
              </span>
            </div>
          )}

          {dividendCagr !== null && (
            <div className="flex items-center gap-1.5 rounded-lg border border-border bg-surface-muted/30 px-3 py-1.5">
              <span className="text-xs text-text-secondary">3Y Dividend CAGR:</span>
              <span
                className={`font-mono text-xs font-bold ${
                  dividendCagr.cagr >= 0 ? "text-gain" : "text-loss"
                }`}
              >
                {dividendCagr.cagr >= 0 ? `+${dividendCagr.cagr.toFixed(1)}%` : `${dividendCagr.cagr.toFixed(1)}%`}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Annual DPS Trend Progression */}
      {annualSummary.length > 1 && (
        <div className="flex flex-col gap-3 p-4 rounded-xl border border-border/70 bg-surface-muted/20">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-text-primary uppercase tracking-wider">
              Annual Dividend Payout Progression (Per Share)
            </span>
            <span className="text-xs text-text-secondary font-mono">
              Total Cumulative DPS: {formatCurrency(totalHistoricalDps)}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3 pt-2">
            {annualSummary.slice(0, 8).map(({ year, totalDps }) => {
              const heightPct = Math.max(15, (totalDps / maxAnnualDps) * 100);
              return (
                <div
                  key={year}
                  className="flex flex-col items-center justify-end gap-2 p-2.5 rounded-lg border border-border/50 bg-surface"
                >
                  <span className="font-mono text-xs font-bold text-text-primary">
                    ₹{totalDps.toFixed(1)}
                  </span>
                  <div className="h-14 w-full bg-surface-muted/40 rounded p-0.5 flex flex-col justify-end">
                    <div
                      style={{ height: `${heightPct}%` }}
                      className="w-full bg-gain/80 rounded transition-all duration-300"
                    />
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-text-secondary">
                    {year}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Chronological Payments Table */}
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full border-collapse text-table-cell">
          <caption className="sr-only">
            Per-share dividend payments ordered by ex-date, most recent first.
          </caption>
          <thead>
            <tr className="border-b border-border text-left bg-base/50">
              <th scope="col" className="py-2.5 px-4 text-label uppercase text-text-secondary">
                Ex-Date
              </th>
              <th scope="col" className="py-2.5 px-4 text-right text-label uppercase text-text-secondary">
                Amount (Per Share)
              </th>
              <th scope="col" className="py-2.5 px-4 text-center text-label uppercase text-text-secondary">
                Dividend Type
              </th>
            </tr>
          </thead>
          <tbody>
            {sortedRecords.map((r, i) => (
              <tr
                key={`${r.ex_date}-${i}`}
                className="border-b border-border/40 last:border-b-0 hover:bg-base/30 transition-colors"
              >
                <td className="py-3 px-4 tabular-nums text-text-primary font-medium">
                  {formatDate(r.ex_date)}
                </td>
                <td className="py-3 px-4 text-right tabular-nums font-mono font-bold text-text-primary">
                  {formatCurrency(r.amount_per_share)}
                </td>
                <td className="py-3 px-4 text-center">
                  {getTypeBadge(r.dividend_type)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
