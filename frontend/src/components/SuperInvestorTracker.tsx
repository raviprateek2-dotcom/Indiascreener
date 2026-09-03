"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import type { SuperInvestorsResponse } from "@/lib/types";
import { Users, ExternalLink, ArrowUpRight, ArrowDownRight, Sparkles, Search } from "lucide-react";

const DEFAULT_SUPER_INVESTORS: SuperInvestorsResponse = {
  total_investors_tracked: 3,
  disclaimer: "SEBI educational disclaimer: Quarterly shareholding filings (NSE/BSE >1% public disclosures).",
  investors: [
    {
      slug: "radhakishan-damani",
      name: "Radhakishan Damani",
      avatar_url: null,
      investing_style: "Value Compounding",
      bio: "Veteran value investor and founder of Avenue Supermarts.",
      total_net_worth_cr: 184250,
      holdings_count: 2,
      top_sectors: [
        { sector: "Retail", percentage: 88.5 },
        { sector: "FMCG", percentage: 11.5 },
      ],
      top_holdings: [
        {
          symbol: "DMART",
          company_name: "Avenue Supermarts Ltd",
          sector: "Retail",
          stake_pct: 67.2,
          holding_value_cr: 168400,
          change_qtr: "UNCHANGED",
          change_pct: 0,
          date: "2026-06-30",
        },
        {
          symbol: "VSTIND",
          company_name: "VST Industries Ltd",
          sector: "FMCG",
          stake_pct: 32.7,
          holding_value_cr: 1980,
          change_qtr: "INCREASED",
          change_pct: 1.2,
          date: "2026-06-30",
        },
      ],
    },
    {
      slug: "vijay-kedia",
      name: "Vijay Kedia",
      avatar_url: null,
      investing_style: "SMILE Framework",
      bio: "Spotting turnaround multibaggers.",
      total_net_worth_cr: 1820,
      holdings_count: 1,
      top_sectors: [{ sector: "Telecom", percentage: 100 }],
      top_holdings: [
        {
          symbol: "TEJASNET",
          company_name: "Tejas Networks Ltd",
          sector: "Telecom",
          stake_pct: 1.9,
          holding_value_cr: 395,
          change_qtr: "NEW",
          change_pct: 1.9,
          date: "2026-06-30",
        },
      ],
    },
  ],
};

export function SuperInvestorTracker({ data }: { data?: SuperInvestorsResponse }) {
  const dataset = useMemo(() => data || DEFAULT_SUPER_INVESTORS, [data]);
  const investors = useMemo(() => dataset.investors || [], [dataset]);

  const [selectedInvestorSlug, setSelectedInvestorSlug] = useState<string>(
    investors[0]?.slug || "radhakishan-damani"
  );
  const [filterQuery, setFilterQuery] = useState("");

  const selectedInvestor = useMemo(() => {
    return investors.find((inv) => inv.slug === selectedInvestorSlug) || investors[0];
  }, [investors, selectedInvestorSlug]);

  const filteredHoldings = useMemo(() => {
    if (!selectedInvestor) return [];
    if (!filterQuery.trim()) return selectedInvestor.top_holdings || [];
    const q = filterQuery.toLowerCase();
    return (selectedInvestor.top_holdings || []).filter(
      (h) => h.company_name.toLowerCase().includes(q) || h.symbol.toLowerCase().includes(q)
    );
  }, [selectedInvestor, filterQuery]);

  if (!selectedInvestor) return null;

  return (
    <div className="rounded-2xl border border-border/80 bg-surface/90 backdrop-blur-md p-5 sm:p-7 shadow-lg flex flex-col gap-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-accent" />
            <span className="text-[11px] uppercase tracking-wider font-mono font-bold text-accent">
              Institutional Clones &amp; Portfolios
            </span>
          </div>
          <h3 className="font-display text-lg sm:text-xl font-extrabold text-text-primary mt-1">
            Superstar &amp; Ace Investor Portfolios
          </h3>
          <p className="text-xs text-text-secondary mt-0.5">
            Quarterly public filings (&gt;1% shareholding) of India&apos;s leading market veterans.
          </p>
        </div>
      </div>

      {/* Investor Selection Tabs */}
      <div className="flex flex-wrap gap-2.5">
        {investors.map((inv) => (
          <button
            key={inv.slug}
            type="button"
            onClick={() => {
              setSelectedInvestorSlug(inv.slug);
              setFilterQuery("");
            }}
            className={`px-4 py-2.5 rounded-xl border text-left transition-all press-scale ${
              selectedInvestor.slug === inv.slug
                ? "bg-surface-elevated border-accent shadow-md ring-1 ring-accent/40"
                : "bg-surface-muted/40 border-border/60 hover:bg-surface-elevated hover:border-border"
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-text-primary">{inv.name}</span>
              <span className="text-[10px] text-text-secondary font-mono">
                ₹{inv.total_net_worth_cr.toLocaleString("en-IN")} Cr
              </span>
            </div>
          </button>
        ))}
      </div>

      {/* Selected Investor Profile Card */}
      <div className="p-4 rounded-xl border border-border/70 bg-surface-muted/40 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-display text-base sm:text-lg font-bold text-text-primary">
              {selectedInvestor.name}
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-accent/10 text-accent border border-accent/20">
              {selectedInvestor.investing_style}
            </span>
          </div>
          <p className="text-xs text-text-secondary mt-1 max-w-xl">{selectedInvestor.bio}</p>
        </div>

        <div className="flex items-center gap-4 text-xs font-mono">
          <div className="text-right">
            <span className="text-text-secondary block text-[10px] uppercase">Net Worth</span>
            <span className="font-bold text-text-primary text-sm sm:text-base">
              ₹{selectedInvestor.total_net_worth_cr.toLocaleString("en-IN")} Cr
            </span>
          </div>
          <div className="text-right">
            <span className="text-text-secondary block text-[10px] uppercase">Tracked Stakes</span>
            <span className="font-bold text-text-primary text-sm sm:text-base">
              {selectedInvestor.holdings_count}
            </span>
          </div>
        </div>
      </div>

      {/* Filter Search Input */}
      <div className="relative">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-text-secondary" />
        <input
          type="text"
          value={filterQuery}
          onChange={(e) => setFilterQuery(e.target.value)}
          placeholder="Filter holdings..."
          className="w-full pl-9 pr-4 py-2 rounded-xl bg-surface border border-border/70 text-xs text-text-primary placeholder:text-text-secondary focus:outline-none focus:border-accent"
        />
      </div>

      {/* Top Holdings Table */}
      {filteredHoldings.length === 0 ? (
        <div className="p-6 text-center text-xs text-text-secondary rounded-xl border border-border/60 bg-surface">
          No holdings found matching &quot;{filterQuery}&quot;.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border/60 bg-surface">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-border text-left bg-base/50">
                <th className="px-4 py-2.5 uppercase font-bold text-text-secondary">Company</th>
                <th className="px-4 py-2.5 uppercase font-bold text-text-secondary">Symbol</th>
                <th className="px-4 py-2.5 text-right uppercase font-bold text-text-secondary">Stake %</th>
                <th className="px-4 py-2.5 text-right uppercase font-bold text-text-secondary">Holding Value</th>
                <th className="px-4 py-2.5 text-right uppercase font-bold text-text-secondary">QoQ Action</th>
                <th className="px-4 py-2.5 text-center uppercase font-bold text-text-secondary">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {filteredHoldings.map((h) => (
                <tr key={h.symbol} className="hover:bg-surface-elevated/60 transition-colors">
                  <td className="px-4 py-3 font-medium text-text-primary">
                    <Link
                      href={`/stocks/${h.symbol.toLowerCase()}`}
                      className="hover:text-accent"
                    >
                      {h.company_name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 font-mono font-bold text-text-secondary">
                    {h.symbol}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold text-text-primary">
                    {h.stake_pct.toFixed(1)}%
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-text-primary">
                    ₹{h.holding_value_cr.toLocaleString("en-IN")} Cr
                  </td>
                  <td className="px-4 py-3 text-right font-mono">
                    {h.change_qtr === "INCREASED" || h.change_qtr === "NEW" ? (
                      <span className="inline-flex items-center gap-0.5 text-gain-strong font-bold">
                        <ArrowUpRight className="h-3 w-3" />
                        {h.change_qtr === "NEW" ? "New Entry" : `+${h.change_pct.toFixed(1)}%`}
                      </span>
                    ) : h.change_qtr === "DECREASED" ? (
                      <span className="inline-flex items-center gap-0.5 text-loss-strong font-bold">
                        <ArrowDownRight className="h-3 w-3" />
                        {h.change_pct.toFixed(1)}%
                      </span>
                    ) : (
                      <span className="text-text-secondary">Unchanged</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <Link
                      href={`/stocks/${h.symbol.toLowerCase()}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-surface-muted border border-border/80 text-[11px] font-medium text-text-primary hover:bg-accent hover:text-accent-contrast transition-colors"
                    >
                      <span>Analyze</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {dataset.disclaimer && (
        <p className="text-[11px] text-text-secondary flex items-center gap-1.5 border-t border-border/40 pt-3">
          <Sparkles className="h-3.5 w-3.5 text-accent shrink-0" />
          <span>{dataset.disclaimer}</span>
        </p>
      )}
    </div>
  );
}
