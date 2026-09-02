"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { CompanyLogo } from "./CompanyLogo";
import type { BulkBlockDealsResponse } from "@/lib/types";
import { createStockSlug } from "@/lib/slugify";
import { formatCurrency } from "@/lib/format";

interface BulkBlockDealsWidgetProps {
  data: BulkBlockDealsResponse;
}

type FilterTab = "ALL" | "BULK" | "BLOCK" | "INSIDER";

export function BulkBlockDealsWidget({ data }: BulkBlockDealsWidgetProps) {
  const [tab, setTab] = useState<FilterTab>("ALL");
  const [search, setSearch] = useState("");

  const filteredDeals = useMemo(() => {
    let list = data.deals;
    if (tab === "BULK") {
      list = list.filter((d) => d.deal_type === "BULK");
    } else if (tab === "BLOCK") {
      list = list.filter((d) => d.deal_type === "BLOCK");
    } else if (tab === "INSIDER") {
      list = list.filter((d) => d.deal_type.startsWith("INSIDER"));
    }

    if (search.trim()) {
      const q = search.toLowerCase().trim();
      list = list.filter(
        (d) =>
          d.symbol.toLowerCase().includes(q) ||
          d.company_name.toLowerCase().includes(q) ||
          d.client_name.toLowerCase().includes(q),
      );
    }
    return list;
  }, [data.deals, tab, search]);

  const { summary } = data;

  return (
    <div
      className="rounded-xl border border-border bg-surface p-6 flex flex-col gap-6 shadow-sm"
      data-testid="bulk-block-deals-widget"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 rounded-full bg-accent animate-pulse" />
            <h3 className="text-base font-bold text-text-primary tracking-tight">
              Institutional Bulk, Block &amp; Insider Deals Tracker
            </h3>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            Real-time disclosures of large-volume institutional transactions (&ge;0.5% equity or &ge;₹10 Cr) and promoter insider trades
          </p>
        </div>

        {/* Search input */}
        <input
          type="text"
          placeholder="Filter by symbol, fund, or promoter..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="rounded-lg border border-border bg-surface-muted/40 px-3 py-1.5 text-xs text-text-primary placeholder:text-text-secondary focus:border-accent focus:outline-none w-64"
        />
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-border bg-surface-muted/30 flex flex-col gap-1">
          <span className="text-[11px] font-semibold uppercase text-text-secondary">
            Total Deals Tracked
          </span>
          <div className="text-2xl font-bold font-mono text-text-primary">
            {summary.total_deals_count}
          </div>
          <span className="text-[11px] text-text-secondary">Universe institutional activity</span>
        </div>

        <div className="p-4 rounded-xl border border-gain/30 bg-gain/5 flex flex-col gap-1">
          <span className="text-[11px] font-semibold uppercase text-gain">
            Total Institutional Buy Value
          </span>
          <div className="text-2xl font-bold font-mono text-gain">
            ₹{summary.total_buy_value_cr.toLocaleString()} Cr
          </div>
          <span className="text-[11px] text-text-secondary">Accumulation volume</span>
        </div>

        <div className="p-4 rounded-xl border border-loss/30 bg-loss/5 flex flex-col gap-1">
          <span className="text-[11px] font-semibold uppercase text-loss">
            Total Institutional Sell Value
          </span>
          <div className="text-2xl font-bold font-mono text-loss">
            ₹{summary.total_sell_value_cr.toLocaleString()} Cr
          </div>
          <span className="text-[11px] text-text-secondary">Distribution volume</span>
        </div>

        <div className="p-4 rounded-xl border border-border bg-surface-muted/30 flex flex-col gap-1">
          <span className="text-[11px] font-semibold uppercase text-text-secondary">
            Net Smart-Money Flow
          </span>
          <div
            className={`text-2xl font-bold font-mono ${
              summary.net_institutional_flow_cr >= 0 ? "text-gain" : "text-loss"
            }`}
          >
            {summary.net_institutional_flow_cr >= 0 ? "+" : ""}
            ₹{summary.net_institutional_flow_cr.toLocaleString()} Cr
          </div>
          <span className="text-[11px] text-text-secondary">
            {summary.net_institutional_flow_cr >= 0 ? "Net institutional buying" : "Net institutional selling"}
          </span>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 border-b border-border/40 pb-2">
        <button
          type="button"
          onClick={() => setTab("ALL")}
          className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
            tab === "ALL"
              ? "bg-accent text-accent-contrast shadow-sm"
              : "bg-surface-muted text-text-secondary hover:text-text-primary"
          }`}
        >
          All Deals ({data.deals.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("BULK")}
          className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
            tab === "BULK"
              ? "bg-accent text-accent-contrast shadow-sm"
              : "bg-surface-muted text-text-secondary hover:text-text-primary"
          }`}
        >
          Bulk Deals (&ge;0.5%)
        </button>
        <button
          type="button"
          onClick={() => setTab("BLOCK")}
          className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
            tab === "BLOCK"
              ? "bg-accent text-accent-contrast shadow-sm"
              : "bg-surface-muted text-text-secondary hover:text-text-primary"
          }`}
        >
          Block Deals (&ge;₹10 Cr)
        </button>
        <button
          type="button"
          onClick={() => setTab("INSIDER")}
          className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
            tab === "INSIDER"
              ? "bg-accent text-accent-contrast shadow-sm"
              : "bg-surface-muted text-text-secondary hover:text-text-primary"
          }`}
        >
          Insider &amp; Promoter Trades
        </button>
      </div>

      {/* Deals Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left border-collapse min-w-[700px]">
          <thead>
            <tr className="border-b border-border text-text-secondary text-[10px] uppercase">
              <th className="py-2.5 px-3">Date</th>
              <th className="py-2.5 px-3">Security</th>
              <th className="py-2.5 px-3">Deal Type</th>
              <th className="py-2.5 px-3">Client / Fund / Insider</th>
              <th className="py-2.5 px-3 text-center">Action</th>
              <th className="py-2.5 px-3 text-right">Quantity</th>
              <th className="py-2.5 px-3 text-right">Trade Price</th>
              <th className="py-2.5 px-3 text-right">Value (₹ Cr)</th>
              <th className="py-2.5 px-3 text-center">Exch</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {filteredDeals.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-8 text-center text-text-secondary">
                  No institutional deals match your filter criteria.
                </td>
              </tr>
            ) : (
              filteredDeals.map((deal) => (
                <tr key={deal.id} className="hover:bg-surface-muted/30 transition-colors">
                  <td className="py-2.5 px-3 font-mono text-text-secondary whitespace-nowrap">
                    {deal.date}
                  </td>
                  <td className="py-2.5 px-3">
                    <Link
                      href={`/stocks/${createStockSlug(deal.symbol, deal.company_name)}`}
                      className="font-bold text-text-primary hover:text-accent hover:underline flex items-center gap-2"
                    >
                      <CompanyLogo symbol={deal.symbol} name={deal.company_name} size={22} />
                      <div className="flex flex-col">
                        <span>{deal.symbol}</span>
                        <span className="text-[11px] font-normal text-text-secondary truncate max-w-[140px]">
                          {deal.company_name}
                        </span>
                      </div>
                    </Link>
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        deal.deal_type === "BULK"
                          ? "bg-series-4/10 text-series-4 border border-series-4/20"
                          : deal.deal_type === "BLOCK"
                            ? "bg-info/10 text-info border border-info/20"
                            : "bg-accent/10 text-accent border border-accent/20"
                      }`}
                    >
                      {deal.deal_type.replace("_", " ")}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 font-medium text-text-primary max-w-[220px] truncate">
                    {deal.client_name}
                  </td>
                  <td className="py-2.5 px-3 text-center whitespace-nowrap">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        deal.action === "BUY"
                          ? "bg-gain/10 text-gain"
                          : "bg-loss/10 text-loss"
                      }`}
                    >
                      {deal.action}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-text-primary">
                    {deal.quantity.toLocaleString("en-IN")}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-text-primary">
                    {formatCurrency(deal.trade_price)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-text-primary">
                    {deal.value_cr !== null && deal.value_cr !== undefined ? `₹${deal.value_cr.toFixed(2)} Cr` : "—"}
                  </td>
                  <td className="py-2.5 px-3 text-center font-mono text-[10px] text-text-secondary">
                    {deal.exchange}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
