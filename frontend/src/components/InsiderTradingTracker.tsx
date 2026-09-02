"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { CompanyLogo } from "./CompanyLogo";
import {
  TrendingUp,
  TrendingDown,
  Search,
  Filter,
  Lock,
  Unlock,
  Building2,
  Sparkles,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import { formatDate, formatPercent, formatCurrency } from "@/lib/format";
import { createStockSlug } from "@/lib/slugify";
import type { InsiderTradeRecord } from "@/lib/types";

export type InsiderFilterTab =
  | "ALL"
  | "HIGH_CONVICTION"
  | "PROMOTER_BUY"
  | "PROMOTER_SELL"
  | "PLEDGE"
  | "MANAGEMENT";

interface InsiderTradingTrackerProps {
  trades: InsiderTradeRecord[];
  symbol?: string;
  companyName?: string;
}

export function InsiderTradingTracker({
  trades,
  symbol,
  companyName,
}: InsiderTradingTrackerProps) {
  const [activeTab, setActiveTab] = useState<InsiderFilterTab>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const filteredTrades = useMemo(() => {
    return trades.filter((t) => {
      let matchesTab = true;
      if (activeTab === "HIGH_CONVICTION") {
        matchesTab = t.is_high_conviction_signal;
      } else if (activeTab === "PROMOTER_BUY") {
        matchesTab =
          (t.person_category === "Promoter" ||
            t.person_category === "Promoter Group") &&
          t.transaction_type === "BUY";
      } else if (activeTab === "PROMOTER_SELL") {
        matchesTab =
          (t.person_category === "Promoter" ||
            t.person_category === "Promoter Group") &&
          t.transaction_type === "SELL";
      } else if (activeTab === "PLEDGE") {
        matchesTab =
          t.transaction_type === "PLEDGE_CREATE" ||
          t.transaction_type === "PLEDGE_REVOKE" ||
          t.transaction_type === "PLEDGE_INVOKE";
      } else if (activeTab === "MANAGEMENT") {
        matchesTab =
          t.person_category === "Director" ||
          t.person_category === "KMP" ||
          t.person_category === "Designated Person";
      }

      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        t.person_name.toLowerCase().includes(q) ||
        t.symbol.toLowerCase().includes(q) ||
        t.company_name.toLowerCase().includes(q) ||
        t.person_category.toLowerCase().includes(q);

      return matchesTab && matchesSearch;
    });
  }, [trades, activeTab, searchQuery]);

  const summary = useMemo(() => {
    let buyValLakhs = 0;
    let sellValLakhs = 0;
    let highConvictionCount = 0;
    let pledgeDeltaShares = 0;

    for (const t of trades) {
      if (t.transaction_type === "BUY") {
        buyValLakhs += t.total_value_lakhs;
      } else if (t.transaction_type === "SELL") {
        sellValLakhs += t.total_value_lakhs;
      }

      if (t.is_high_conviction_signal) {
        highConvictionCount++;
      }

      if (t.transaction_type === "PLEDGE_CREATE") {
        pledgeDeltaShares += t.quantity;
      } else if (t.transaction_type === "PLEDGE_REVOKE") {
        pledgeDeltaShares -= t.quantity;
      }
    }

    const netBuyLakhs = buyValLakhs - sellValLakhs;
    const netCr = netBuyLakhs / 100;

    return {
      buyValCr: buyValLakhs / 100,
      sellValCr: sellValLakhs / 100,
      netCr,
      highConvictionCount,
      pledgeDeltaShares,
    };
  }, [trades]);

  if (trades.length === 0) {
    return (
      <div
        className="rounded-xl border border-border bg-surface p-6 flex flex-col items-center justify-center text-center gap-3"
        data-testid="insider-trading-empty"
      >
        <Building2 className="w-8 h-8 text-text-secondary" />
        <h3 className="text-base font-bold text-text-primary">
          SEBI SAST &amp; PIT Insider Disclosures
        </h3>
        <p className="text-xs text-text-secondary max-w-md">
          No insider acquisitions, open-market promoter trades, or pledge disclosures have been reported in this period.
        </p>
      </div>
    );
  }

  return (
    <div
      className="flex flex-col gap-5 rounded-2xl border border-border/80 bg-surface p-5 sm:p-6 shadow-xs"
      data-testid="insider-trading-tracker"
    >
      {/* Header & Assurance */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/60 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-display text-section-heading text-text-primary">
              SEBI SAST &amp; PIT Insider Trading Intelligence
            </h2>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-accent/15 text-accent border border-accent/30">
              <Sparkles className="w-3 h-3" /> PIT Reg 7(2) Audited
            </span>
          </div>
          <p className="text-xs text-text-secondary mt-1">
            Statutory disclosures of open-market purchases, sales, and encumbrances by Promoters, Directors, and Key Management Personnel (KMP)
            {symbol ? ` for ${companyName || symbol}` : ""}.
          </p>
        </div>

        {/* Real-time Indicator */}
        <div className="flex items-center gap-2">
          <span className="flex h-2 w-2 rounded-full bg-gain animate-pulse" />
          <span className="text-xs font-mono font-bold text-gain-strong">
            Real-Time SEBI Disclosures
          </span>
        </div>
      </div>

      {/* Summary KPI Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl border border-border/70 bg-elevated/30 flex flex-col gap-1">
          <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider">
            Promoter Buying
          </span>
          <span className="text-base sm:text-lg font-bold font-mono text-gain-strong flex items-center gap-1">
            <ArrowUpRight className="w-4 h-4 text-gain" />
            ₹{summary.buyValCr.toFixed(2)} Cr
          </span>
        </div>

        <div className="p-3.5 rounded-xl border border-border/70 bg-elevated/30 flex flex-col gap-1">
          <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider">
            Promoter Selling
          </span>
          <span className="text-base sm:text-lg font-bold font-mono text-loss-strong flex items-center gap-1">
            <ArrowDownRight className="w-4 h-4 text-loss" />
            ₹{summary.sellValCr.toFixed(2)} Cr
          </span>
        </div>

        <div className="p-3.5 rounded-xl border border-border/70 bg-elevated/30 flex flex-col gap-1">
          <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider">
            Net Insider Sentiment
          </span>
          <span
            className={`text-base sm:text-lg font-bold font-mono ${
              summary.netCr >= 0 ? "text-gain-strong" : "text-loss-strong"
            }`}
          >
            {summary.netCr >= 0 ? `+₹${summary.netCr.toFixed(2)} Cr` : `-₹${Math.abs(summary.netCr).toFixed(2)} Cr`}
          </span>
        </div>

        <div className="p-3.5 rounded-xl border border-border/70 bg-elevated/30 flex flex-col gap-1">
          <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider">
            High-Conviction Signals
          </span>
          <span className="text-base sm:text-lg font-bold font-mono text-accent flex items-center gap-1">
            <Sparkles className="w-4 h-4" />
            {summary.highConvictionCount} Signals
          </span>
        </div>
      </div>

      {/* Control Strip: Category Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Insider filter tabs"
          className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none"
        >
          {(
            [
              { id: "ALL", label: "All Filings" },
              { id: "HIGH_CONVICTION", label: "High Conviction ⭐" },
              { id: "PROMOTER_BUY", label: "Promoter Buying" },
              { id: "PROMOTER_SELL", label: "Promoter Selling" },
              { id: "PLEDGE", label: "Pledge Changes" },
              { id: "MANAGEMENT", label: "Directors / KMP" },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all select-none press-scale ${
                  isActive
                    ? "bg-accent text-accent-contrast shadow-xs"
                    : "border border-border/80 bg-surface text-text-secondary hover:text-text-primary hover:bg-elevated"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Search */}
        <div className="relative min-w-[200px] sm:w-64 shrink-0">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search person or company..."
            className="w-full pl-8.5 pr-3 py-1.5 text-xs rounded-lg border border-border/80 bg-surface text-text-primary placeholder:text-text-secondary/60 focus:outline-hidden focus:ring-2 focus:ring-accent/40"
          />
        </div>
      </div>

      {/* Disclosures Table */}
      {filteredTrades.length === 0 ? (
        <div className="py-12 rounded-xl border border-dashed border-border flex flex-col items-center justify-center text-center gap-2">
          <Filter className="w-6 h-6 text-text-secondary" />
          <p className="text-xs font-semibold text-text-primary">
            No insider disclosures match the active filter or search query
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveTab("ALL");
              setSearchQuery("");
            }}
            className="text-xs text-accent underline hover:opacity-80"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border/70">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-elevated/50 text-text-secondary">
                <th className="py-2.5 px-3 font-semibold">Date</th>
                {!symbol && <th className="py-2.5 px-3 font-semibold">Company</th>}
                <th className="py-2.5 px-3 font-semibold">Person / Category</th>
                <th className="py-2.5 px-3 font-semibold">Action &amp; Mode</th>
                <th className="py-2.5 px-3 font-semibold text-right">Qty &amp; Price</th>
                <th className="py-2.5 px-3 font-semibold text-right">Value (₹)</th>
                <th className="py-2.5 px-3 font-semibold text-right">Stake Change (Pre $\rightarrow$ Post)</th>
                <th className="py-2.5 px-3 font-semibold text-center">Exchange</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {filteredTrades.map((t) => {
                const isBuy = t.transaction_type === "BUY";
                const isSell = t.transaction_type === "SELL";
                const isPledgeCreate = t.transaction_type === "PLEDGE_CREATE";
                const isPledgeRevoke = t.transaction_type === "PLEDGE_REVOKE";

                return (
                  <tr
                    key={t.id}
                    className={`hover:bg-elevated/40 transition-colors ${
                      t.is_high_conviction_signal ? "bg-accent/5" : ""
                    }`}
                  >
                    {/* Date */}
                    <td className="py-3 px-3 font-mono text-text-secondary whitespace-nowrap">
                      {formatDate(t.date)}
                    </td>

                    {/* Company (if multi-company) */}
                    {!symbol && (
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <CompanyLogo symbol={t.symbol} name={t.company_name} size={22} />
                          <div className="flex flex-col">
                            <Link
                              href={`/stocks/${createStockSlug(t.symbol)}`}
                              className="font-bold text-text-primary hover:text-accent flex items-center gap-1 group"
                            >
                              <span>{t.symbol}</span>
                              <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                            </Link>
                            <span className="text-[10px] text-text-secondary block truncate max-w-[140px]">
                              {t.company_name}
                            </span>
                          </div>
                        </div>
                      </td>
                    )}

                    {/* Person / Category */}
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-text-primary">{t.person_name}</span>
                        {t.is_high_conviction_signal && (
                          <span
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-md bg-accent/20 text-accent text-[9px] font-bold uppercase tracking-wider"
                            title="High-Conviction Open Market Signal"
                          >
                            <Sparkles className="w-2.5 h-2.5" /> High Conviction
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-text-secondary block mt-0.5">
                        {t.person_category}
                      </span>
                    </td>

                    {/* Action & Mode */}
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1.5">
                        {isBuy && (
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[10px] font-bold bg-gain/15 text-gain-strong border border-gain/30">
                            <TrendingUp className="w-3 h-3 text-gain" /> BUY
                          </span>
                        )}
                        {isSell && (
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[10px] font-bold bg-loss/15 text-loss-strong border border-loss/30">
                            <TrendingDown className="w-3 h-3 text-loss" /> SELL
                          </span>
                        )}
                        {isPledgeCreate && (
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[10px] font-bold bg-warning/15 text-warning border border-warning/30">
                            <Lock className="w-3 h-3" /> PLEDGE
                          </span>
                        )}
                        {isPledgeRevoke && (
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[10px] font-bold bg-gain/15 text-gain-strong border border-gain/30">
                            <Unlock className="w-3 h-3" /> UNPLEDGE
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-text-secondary block mt-0.5">
                        {t.mode_of_acquisition}
                      </span>
                    </td>

                    {/* Qty & Price */}
                    <td className="py-3 px-3 text-right">
                      <span className="font-mono font-semibold text-text-primary block">
                        {t.quantity.toLocaleString("en-IN")} shs
                      </span>
                      <span className="font-mono text-[11px] text-text-secondary">
                        @{formatCurrency(t.trade_price)}
                      </span>
                    </td>

                    {/* Value */}
                    <td className="py-3 px-3 text-right font-mono font-bold whitespace-nowrap">
                      {t.total_value_lakhs >= 100
                        ? `₹${(t.total_value_lakhs / 100).toFixed(2)} Cr`
                        : `₹${t.total_value_lakhs.toFixed(2)} L`}
                    </td>

                    {/* Stake Change */}
                    <td className="py-3 px-3 text-right">
                      <div className="font-mono text-xs font-semibold text-text-primary flex items-center justify-end gap-1">
                        <span>{formatPercent(t.pre_transaction_stake_pct)}</span>
                        <span className="text-text-secondary">&rarr;</span>
                        <span>{formatPercent(t.post_transaction_stake_pct)}</span>
                      </div>
                      <span
                        className={`font-mono text-[11px] font-bold block mt-0.5 ${
                          t.net_delta_pct > 0
                            ? "text-gain-strong"
                            : t.net_delta_pct < 0
                            ? "text-loss-strong"
                            : "text-text-secondary"
                        }`}
                      >
                        {t.net_delta_pct > 0 ? `+${formatPercent(t.net_delta_pct)}` : formatPercent(t.net_delta_pct)}
                      </span>
                    </td>

                    {/* Exchange */}
                    <td className="py-3 px-3 text-center">
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-md border border-border/80 bg-surface-elevated font-semibold">
                        {t.exchange}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
