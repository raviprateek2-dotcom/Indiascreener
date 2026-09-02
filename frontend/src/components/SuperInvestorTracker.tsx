"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { CompanyLogo } from "./CompanyLogo";
import type { SuperInvestorsResponse, SuperInvestorSummary } from "@/lib/types";
import { formatPercent } from "@/lib/format";

interface SuperInvestorTrackerProps {
  data: SuperInvestorsResponse;
}

export function SuperInvestorTracker({ data }: SuperInvestorTrackerProps) {
  const investors = useMemo(() => data.investors || [], [data.investors]);
  const [selectedSlug, setSelectedSlug] = useState<string>(
    investors[0]?.slug || "radhakishan-damani",
  );
  const [holdingSearch, setHoldingSearch] = useState("");

  const activeInvestor: SuperInvestorSummary | undefined = useMemo(() => {
    return investors.find((inv) => inv.slug === selectedSlug) || investors[0];
  }, [investors, selectedSlug]);

  const filteredHoldings = useMemo(() => {
    if (!activeInvestor) return [];
    const term = holdingSearch.trim().toLowerCase();
    if (!term) return activeInvestor.top_holdings;
    return activeInvestor.top_holdings.filter(
      (h) =>
        h.symbol.toLowerCase().includes(term) ||
        h.company_name.toLowerCase().includes(term) ||
        h.sector.toLowerCase().includes(term),
    );
  }, [activeInvestor, holdingSearch]);

  if (investors.length === 0) {
    return null;
  }

  return (
    <div
      className="rounded-xl border border-border bg-surface p-6 flex flex-col gap-6 shadow-sm"
      data-testid="super-investor-tracker"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/60 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 rounded-full bg-accent animate-pulse" />
            <h3 className="text-base font-bold text-text-primary tracking-tight">
              Superstar & Ace Investor Portfolios
            </h3>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            Track public shareholding, high-conviction holdings, and quarterly stake changes of India&apos;s leading investors
          </p>
        </div>

        <div className="flex items-center gap-2 px-3 py-1 rounded-lg bg-surface-muted border border-border text-xs font-semibold text-text-secondary">
          <span>{data.total_investors_tracked} Ace Investors Tracked</span>
        </div>
      </div>

      {/* Investor Switcher Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        {investors.map((inv) => {
          const isSelected = inv.slug === selectedSlug;
          return (
            <button
              key={inv.slug}
              type="button"
              onClick={() => {
                setSelectedSlug(inv.slug);
                setHoldingSearch("");
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap flex items-center gap-2 border ${
                isSelected
                  ? "bg-accent text-accent-contrast border-accent shadow-sm"
                  : "bg-surface-muted text-text-secondary border-border hover:text-text-primary hover:border-text-secondary/40"
              }`}
            >
              <span>{inv.name}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                  isSelected ? "bg-black/10 text-accent-contrast" : "bg-surface text-text-secondary"
                }`}
              >
                ₹{inv.total_net_worth_cr >= 1000 ? `${(inv.total_net_worth_cr / 1000).toFixed(1)}k Cr` : `${inv.total_net_worth_cr} Cr`}
              </span>
            </button>
          );
        })}
      </div>

      {activeInvestor && (
        <div className="flex flex-col gap-6">
          {/* Investor Profile Summary Card */}
          <div className="p-4 rounded-xl bg-surface-muted/60 border border-border/80 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-col gap-1 max-w-2xl">
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-bold text-text-primary">{activeInvestor.name}</h4>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-accent/15 text-accent border border-accent/30">
                  {activeInvestor.investing_style}
                </span>
              </div>
              <p className="text-xs text-text-secondary leading-relaxed">{activeInvestor.bio}</p>
            </div>

            <div className="flex flex-wrap items-center gap-4 border-t md:border-t-0 md:border-l border-border/60 pt-3 md:pt-0 md:pl-4">
              <div className="flex flex-col">
                <span className="text-[10px] font-semibold text-text-secondary uppercase tracking-wider">
                  Public Net Worth
                </span>
                <span className="text-sm font-black font-mono text-accent">
                  ₹{activeInvestor.total_net_worth_cr.toLocaleString("en-IN")} Cr
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] font-semibold text-text-secondary uppercase tracking-wider">
                  Tracked Stocks
                </span>
                <span className="text-sm font-black font-mono text-text-primary">
                  {activeInvestor.holdings_count}
                </span>
              </div>
              <Link
                href={`/market/super-investors/${activeInvestor.slug}`}
                className="rounded-lg bg-accent px-3 py-1.5 text-xs font-bold text-accent-contrast transition-opacity hover:opacity-90 whitespace-nowrap shadow-sm"
              >
                Deep-Dive Portfolio →
              </Link>
            </div>
          </div>

          {/* Sector Allocation Breakdown */}
          {activeInvestor.top_sectors && activeInvestor.top_sectors.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className="text-xs font-bold text-text-primary">Sector Allocation</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {activeInvestor.top_sectors.map((sec) => (
                  <div
                    key={sec.sector}
                    className="p-2.5 rounded-lg bg-surface-muted border border-border flex flex-col justify-between"
                  >
                    <span className="text-[11px] font-medium text-text-secondary truncate" title={sec.sector}>
                      {sec.sector}
                    </span>
                    <span className="text-xs font-black font-mono text-text-primary mt-1">
                      {formatPercent(sec.percentage)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Holdings Section */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-bold text-text-primary">
                High-Conviction Public Holdings ({filteredHoldings.length})
              </span>
              <div className="w-full sm:w-64">
                <input
                  type="text"
                  placeholder="Filter holdings..."
                  value={holdingSearch}
                  onChange={(e) => setHoldingSearch(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-border bg-surface text-xs text-text-primary placeholder:text-text-secondary focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>
            </div>

            {filteredHoldings.length > 0 ? (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-left text-xs border-collapse min-w-[620px]">
                  <thead>
                    <tr className="border-b border-border bg-surface-muted text-[11px] font-semibold text-text-secondary">
                      <th className="py-2.5 px-3">Company</th>
                      <th className="py-2.5 px-3">Sector</th>
                      <th className="py-2.5 px-3 text-right">Stake (%)</th>
                      <th className="py-2.5 px-3 text-right">Holding Value</th>
                      <th className="py-2.5 px-3 text-center">Quarter Action</th>
                      <th className="py-2.5 px-3 text-right">Disclosed Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60 bg-surface">
                    {filteredHoldings.map((h) => {
                      const isBuy = h.change_qtr === "INCREASED" || h.change_qtr === "NEW";
                      const isSell = h.change_qtr === "DECREASED";

                      return (
                        <tr key={h.symbol} className="hover:bg-surface-muted/40 transition-colors">
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2.5">
                              <CompanyLogo symbol={h.symbol} name={h.company_name} size={24} />
                              <div className="flex flex-col">
                                <Link
                                  href={`/stocks/${h.symbol.toLowerCase()}`}
                                  className="font-bold text-accent hover:underline font-mono"
                                >
                                  {h.symbol}
                                </Link>
                                <span className="text-[11px] text-text-secondary truncate max-w-[180px]">
                                  {h.company_name}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-text-secondary">{h.sector}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-text-primary">
                            {formatPercent(h.stake_pct)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-text-primary">
                            ₹{h.holding_value_cr.toLocaleString("en-IN")} Cr
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                                isBuy
                                  ? "bg-gain/15 text-gain border border-gain/30"
                                  : isSell
                                  ? "bg-loss/15 text-loss border border-loss/30"
                                  : "bg-surface-muted text-text-secondary border border-border"
                              }`}
                            >
                              {h.change_qtr === "NEW"
                                ? "★ NEW"
                                : h.change_qtr === "INCREASED"
                                ? `▲ +${h.change_pct}%`
                                : h.change_qtr === "DECREASED"
                                ? `▼ ${h.change_pct}%`
                                : "UNCHANGED"}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-[11px] text-text-secondary">
                            {h.date}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-4 rounded-lg border border-dashed border-border bg-surface-muted/30 text-center text-xs text-text-secondary">
                No holdings found matching &ldquo;{holdingSearch}&rdquo;
              </div>
            )}
          </div>
        </div>
      )}

      {data.data_disclaimer && (
        <div className="rounded-lg border border-accent/30 bg-accent/5 px-4 py-2.5 text-xs text-text-secondary leading-relaxed">
          <span className="font-semibold text-accent">Data Notice:</span>{" "}
          {data.data_disclaimer}
        </div>
      )}
    </div>
  );
}
