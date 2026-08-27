"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { createStockSlug } from "@/lib/slugify";
import type { UniverseHealthResponse } from "@/lib/types";

export function AdminUniverseHealthPanel({
  data,
  onRefresh,
}: {
  data: UniverseHealthResponse;
  onRefresh?: () => void;
}) {
  const [query, setQuery] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "synced" | "issues">("all");
  const [page, setPage] = useState(1);
  const pageSize = 25;

  const filtered = useMemo(() => {
    return data.companies.filter((c) => {
      const matchesQuery =
        !query ||
        c.symbol.toLowerCase().includes(query.toLowerCase()) ||
        c.name.toLowerCase().includes(query.toLowerCase()) ||
        (c.sector && c.sector.toLowerCase().includes(query.toLowerCase()));

      if (!matchesQuery) return false;

      if (filterMode === "synced") return c.is_synced;
      if (filterMode === "issues") return !c.is_synced;
      return true;
    });
  }, [data.companies, query, filterMode]);

  const totalPages = Math.ceil(filtered.length / pageSize) || 1;
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <section
      aria-label="Universe Health & Single-Company Verification"
      className="flex flex-col gap-6 rounded-2xl border border-border bg-surface p-6 shadow-sm"
    >
      {/* Header with Title and Global Stats */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/60 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex h-3 w-3 rounded-full bg-gain-strong animate-pulse" />
            <h2 className="font-display text-xl font-bold text-text-primary">
              Universe Health &amp; Single-Company Verification
            </h2>
          </div>
          <p className="text-xs text-text-secondary mt-1">
            Real-time data synchronization and integrity audit across each and every company in the universe.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              className="px-3.5 py-1.5 rounded-lg border border-border bg-surface-muted hover:bg-elevated text-xs font-semibold text-text-primary transition-colors press-scale"
            >
              ↻ Re-Audit Universe
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-border/80 bg-surface-muted/40 p-4">
          <span className="text-[11px] font-semibold uppercase text-text-secondary">
            Total Universe Roster
          </span>
          <div className="text-2xl font-mono font-bold text-text-primary mt-1">
            {data.total_companies}
          </div>
          <span className="text-[11px] text-text-secondary">Official Active Equities</span>
        </div>

        <div className="rounded-xl border border-gain-strong/40 bg-gain/5 p-4">
          <span className="text-[11px] font-semibold uppercase text-gain-strong">
            100% Fully Verified
          </span>
          <div className="text-2xl font-mono font-bold text-gain-strong mt-1">
            {data.verified_count}{" "}
            <span className="text-xs font-semibold">({data.verified_pct}%)</span>
          </div>
          <span className="text-[11px] text-text-secondary">Synced to {data.target_date}</span>
        </div>

        <div className="rounded-xl border border-border/80 bg-surface-muted/40 p-4">
          <span className="text-[11px] font-semibold uppercase text-text-secondary">
            Sync Discrepancies
          </span>
          <div className={`text-2xl font-mono font-bold mt-1 ${data.discrepancies_count === 0 ? "text-gain-strong" : "text-loss-strong"}`}>
            {data.discrepancies_count}
          </div>
          <span className="text-[11px] text-text-secondary">
            {data.discrepancies_count === 0 ? "Zero anomalies detected" : "Requires attention"}
          </span>
        </div>

        <div className="rounded-xl border border-border/80 bg-surface-muted/40 p-4">
          <span className="text-[11px] font-semibold uppercase text-text-secondary">
            Target EOD Date
          </span>
          <div className="text-lg font-mono font-bold text-accent mt-1.5">
            {data.target_date}
          </div>
          <span className="text-[11px] text-text-secondary">Audit in {data.elapsed_seconds}s</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search symbol, company name, sector..."
            className="w-full rounded-lg border border-border bg-base px-3.5 py-2 text-xs text-text-primary placeholder:text-text-secondary/60 focus:border-accent focus:outline-hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-text-secondary hover:text-text-primary"
            >
              ×
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setFilterMode("all");
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              filterMode === "all"
                ? "bg-accent text-accent-contrast"
                : "bg-surface-muted border border-border text-text-secondary hover:text-text-primary"
            }`}
          >
            All ({data.total_companies})
          </button>
          <button
            type="button"
            onClick={() => {
              setFilterMode("synced");
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              filterMode === "synced"
                ? "bg-gain-strong text-base font-bold"
                : "bg-surface-muted border border-border text-text-secondary hover:text-text-primary"
            }`}
          >
            Synced ({data.verified_count})
          </button>
          {data.discrepancies_count > 0 && (
            <button
              type="button"
              onClick={() => {
                setFilterMode("issues");
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                filterMode === "issues"
                  ? "bg-loss-strong text-white font-bold"
                  : "bg-surface-muted border border-border text-loss-strong"
              }`}
            >
              Issues ({data.discrepancies_count})
            </button>
          )}
        </div>
      </div>

      {/* Companies Table */}
      <div className="overflow-x-auto rounded-xl border border-border shadow-xs">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-surface-muted border-b border-border text-text-secondary uppercase tracking-wider text-[11px]">
            <tr>
              <th scope="col" className="py-3 px-4 font-semibold">Company &amp; Symbol</th>
              <th scope="col" className="py-3 px-3 font-semibold">Latest Price Date</th>
              <th scope="col" className="py-3 px-3 font-semibold">Technicals Date</th>
              <th scope="col" className="py-3 px-3 font-semibold">Annuals (FY)</th>
              <th scope="col" className="py-3 px-3 font-semibold">Quarterlies</th>
              <th scope="col" className="py-3 px-3 font-semibold">Shareholding</th>
              <th scope="col" className="py-3 px-3 text-right font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40 bg-surface">
            {paginated.map((c) => (
              <tr key={c.symbol} className="hover:bg-base/40 transition-colors">
                <td className="py-2.5 px-4">
                  <div className="flex flex-col">
                    <Link
                      href={`/stocks/${createStockSlug(c.symbol, c.name)}`}
                      className="font-bold text-text-primary hover:text-accent transition-colors truncate max-w-[200px]"
                    >
                      {c.name}
                    </Link>
                    <span className="font-mono text-[10px] text-text-secondary">
                      {c.symbol} {c.sector ? `· ${c.sector}` : ""}
                    </span>
                  </div>
                </td>
                <td className="py-2.5 px-3 font-mono tabular-nums">
                  <span className={c.price_date === data.target_date ? "text-gain-strong font-semibold" : "text-loss-strong font-semibold"}>
                    {c.price_date}
                  </span>
                  <span className="block text-[10px] text-text-secondary">
                    {c.price_history_days} days history
                  </span>
                </td>
                <td className="py-2.5 px-3 font-mono tabular-nums">
                  <span className={c.technicals_date === data.target_date ? "text-gain-strong font-semibold" : "text-loss-strong font-semibold"}>
                    {c.technicals_date}
                  </span>
                  <span className="block text-[10px] text-text-secondary">
                    RSI/SMA/EMA
                  </span>
                </td>
                <td className="py-2.5 px-3 font-mono tabular-nums">
                  <span className="text-text-primary font-medium">{c.latest_fy}</span>
                  <span className="block text-[10px] text-text-secondary">{c.annual_periods} years</span>
                </td>
                <td className="py-2.5 px-3 font-mono tabular-nums">
                  <span className="text-text-primary font-medium">{c.latest_quarter}</span>
                  <span className="block text-[10px] text-text-secondary">{c.quarterly_periods} quarters</span>
                </td>
                <td className="py-2.5 px-3 font-mono tabular-nums text-text-secondary">
                  {c.latest_shareholding || "—"}
                </td>
                <td className="py-2.5 px-3 text-right">
                  {c.is_synced ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gain/10 text-gain-strong font-semibold text-[10px] border border-gain-strong/30">
                      ✓ 100% Synced
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-loss/10 text-loss-strong font-semibold text-[10px] border border-loss-strong/30">
                      ⚠️ Stale Data
                    </span>
                  )}
                </td>
              </tr>
            ))}
            {paginated.length === 0 && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-text-secondary">
                  No companies match the current search filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Controls */}
      <div className="flex items-center justify-between text-xs text-text-secondary pt-2">
        <span>
          Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} of {filtered.length} companies
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3 py-1 rounded border border-border bg-surface disabled:opacity-40 hover:bg-elevated transition-colors"
          >
            Previous
          </button>
          <span className="font-mono px-2">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="px-3 py-1 rounded border border-border bg-surface disabled:opacity-40 hover:bg-elevated transition-colors"
          >
            Next
          </button>
        </div>
      </div>
    </section>
  );
}
