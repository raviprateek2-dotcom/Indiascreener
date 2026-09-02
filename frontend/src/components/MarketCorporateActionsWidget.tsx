"use client";

import Link from "next/link";
import React, { useMemo, useState } from "react";
import { CompanyLogo } from "./CompanyLogo";
import type { MarketCorporateActionsResponse } from "@/lib/types";

interface MarketCorporateActionsWidgetProps {
  data: MarketCorporateActionsResponse;
}

export function MarketCorporateActionsWidget({ data }: MarketCorporateActionsWidgetProps) {
  const items = useMemo(() => data.corporate_actions || [], [data.corporate_actions]);
  const [selectedType, setSelectedType] = useState<string>("ALL");
  const [searchFilter, setSearchFilter] = useState<string>("");
  const [timeTab, setTimeTab] = useState<"upcoming" | "recent" | "all">("upcoming");

  const filteredItems = useMemo(() => {
    let list = items;

    // Filter by timing
    if (timeTab === "upcoming") {
      list = list.filter((i) => i.is_upcoming);
    } else if (timeTab === "recent") {
      list = list.filter((i) => !i.is_upcoming);
    }

    // Filter by action type
    if (selectedType === "DIVIDEND") {
      list = list.filter((i) => i.action_type.toLowerCase().includes("dividend"));
    } else if (selectedType === "SPLIT_BONUS") {
      list = list.filter(
        (i) =>
          i.action_type.toLowerCase().includes("split") ||
          i.action_type.toLowerCase().includes("bonus") ||
          i.action_type.toLowerCase().includes("sub-division"),
      );
    }

    // Filter by text search
    const term = searchFilter.trim().toLowerCase();
    if (term) {
      list = list.filter(
        (i) =>
          i.symbol.toLowerCase().includes(term) ||
          i.company_name.toLowerCase().includes(term) ||
          (i.sector && i.sector.toLowerCase().includes(term)),
      );
    }

    return list;
  }, [items, timeTab, selectedType, searchFilter]);

  if (items.length === 0) {
    return null;
  }

  const upcomingCount = data.summary.upcoming_events;
  const recentCount = data.summary.recent_events;

  return (
    <div
      className="rounded-xl border border-border bg-surface p-6 flex flex-col gap-6 shadow-sm"
      data-testid="market-corporate-actions-widget"
    >
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/60 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 rounded-full bg-accent animate-pulse" />
            <h3 className="text-base font-bold text-text-primary tracking-tight">
              Corporate Actions &amp; Dividend Calendar
            </h3>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            Upcoming ex-dates and recent regulatory disclosures for dividends, stock splits, bonuses, and rights issues
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-lg bg-surface-muted border border-border text-xs font-semibold text-text-secondary">
            {upcomingCount} Upcoming · {recentCount} Recent (Past 90D)
          </span>
        </div>
      </div>

      {/* Controls Bar: Time Filter, Category Chips, and Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Time Tabs */}
        <div className="flex items-center gap-1.5 p-1 rounded-lg bg-surface-muted border border-border">
          <button
            type="button"
            onClick={() => setTimeTab("upcoming")}
            className={`px-3 py-1 text-xs font-bold rounded-md transition-all ${
              timeTab === "upcoming"
                ? "bg-accent text-accent-contrast shadow-sm"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            Upcoming ({upcomingCount})
          </button>
          <button
            type="button"
            onClick={() => setTimeTab("recent")}
            className={`px-3 py-1 text-xs font-bold rounded-md transition-all ${
              timeTab === "recent"
                ? "bg-accent text-accent-contrast shadow-sm"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            Recent History ({recentCount})
          </button>
          <button
            type="button"
            onClick={() => setTimeTab("all")}
            className={`px-3 py-1 text-xs font-bold rounded-md transition-all ${
              timeTab === "all"
                ? "bg-accent text-accent-contrast shadow-sm"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            All ({items.length})
          </button>
        </div>

        {/* Action Type Filters & Search */}
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedType}
            aria-label="Filter by Corporate Action Type"
            onChange={(e) => setSelectedType(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-border bg-surface text-xs text-text-primary focus:border-accent focus:outline-none"
          >
            <option value="ALL">All Event Types</option>
            <option value="DIVIDEND">Dividends Only</option>
            <option value="SPLIT_BONUS">Splits &amp; Bonuses Only</option>
          </select>

          <input
            type="text"
            placeholder="Search company or symbol..."
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-border bg-surface text-xs text-text-primary placeholder:text-text-secondary focus:border-accent focus:outline-none w-48 sm:w-56"
          />
        </div>
      </div>

      {/* Events Table */}
      {filteredItems.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-table-cell">
            <thead>
              <tr className="border-b border-border text-label uppercase text-text-secondary">
                <th className="py-3 px-4 font-semibold">Company / Symbol</th>
                <th className="py-3 px-4 font-semibold">Sector</th>
                <th className="py-3 px-4 font-semibold">Corporate Action</th>
                <th className="py-3 px-4 font-semibold text-right">Details / Amount</th>
                <th className="py-3 px-4 font-semibold text-right">Ex-Date / Record Date</th>
                <th className="py-3 px-4 font-semibold text-center">Timing Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item) => {
                const isDiv = item.action_type.toLowerCase().includes("dividend");
                const isSplit = item.action_type.toLowerCase().includes("split");
                const isBonus = item.action_type.toLowerCase().includes("bonus");

                return (
                  <tr
                    key={item.id}
                    className="border-b border-border/40 hover:bg-surface-muted/50 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <Link
                        href={`/stocks/${encodeURIComponent(item.symbol.toLowerCase())}`}
                        className="group flex items-center gap-2.5"
                      >
                        <CompanyLogo symbol={item.symbol} name={item.company_name} size={24} />
                        <div className="flex flex-col">
                          <span className="font-bold text-text-primary group-hover:text-accent transition-colors">
                            {item.company_name}
                          </span>
                          <span className="font-mono text-[11px] text-text-secondary">
                            {item.symbol}
                          </span>
                        </div>
                      </Link>
                    </td>
                    <td className="py-3 px-4 text-xs text-text-secondary">
                      {item.sector || "—"}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          isDiv
                            ? "bg-gain/15 text-gain border border-gain/20"
                            : isSplit || isBonus
                              ? "bg-accent/15 text-accent border border-accent/20"
                              : "bg-surface-muted text-text-secondary border border-border"
                        }`}
                      >
                        {item.action_type}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-text-primary text-xs">
                      {item.details}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-text-secondary">
                      {item.record_date}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                          item.is_upcoming
                            ? "bg-accent/15 text-accent border border-accent/30"
                            : "bg-surface-muted text-text-secondary border border-border"
                        }`}
                      >
                        {item.is_upcoming
                          ? item.days_until === 0
                            ? "Today"
                            : item.days_until === 1
                              ? "Tomorrow"
                              : `In ${item.days_until} days`
                          : item.days_ago === 0
                            ? "Today"
                            : `${item.days_ago} days ago`}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="py-12 text-center text-xs text-text-secondary border border-dashed border-border rounded-xl">
          No corporate actions found matching your selected filters.
        </div>
      )}
    </div>
  );
}
