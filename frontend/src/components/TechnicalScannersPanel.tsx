"use client";

import Link from "next/link";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Download } from "lucide-react";

import { CompanyLogo } from "@/components/CompanyLogo";
import { SkeletonLines } from "@/components/Skeleton";
import { useSubscription } from "@/lib/subscription";
import { formatPercent, formatRatio } from "@/lib/format";
import { fetchTechnicalScanners, runTechnicalScanner } from "@/lib/session";
import type { TechnicalScannerRunResponse } from "@/lib/types";
import { useAsyncResource } from "@/lib/useAsyncResource";
import { createStockSlug } from "@/lib/slugify";

const FREE_SCANNER_SLUGS = new Set(["golden-cross", "rsi-oversold", "volume-spike"]);

type SortColumn = "close" | "day_change_pct" | "rsi_14" | "sma_50" | "sma_200" | "volume";
type SortDirection = "asc" | "desc";

export function TechnicalScannersPanel() {
  const { isPro } = useSubscription();
  const loadScanners = useCallback(() => fetchTechnicalScanners(), []);
  const scannersResource = useAsyncResource(loadScanners);
  const scanners = useMemo(() => scannersResource.data || [], [scannersResource.data]);

  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [activeSlug, setActiveSlug] = useState<string>("golden-cross");
  const [running, setRunning] = useState<boolean>(false);
  const [runResult, setRunResult] = useState<TechnicalScannerRunResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [searchFilter, setSearchFilter] = useState<string>("");

  // Sorting state
  const [sortColumn, setSortColumn] = useState<SortColumn | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

  const categories = useMemo(() => {
    const set = new Set<string>();
    scanners.forEach((s) => {
      if (s.category) set.add(s.category);
    });
    return ["All", ...Array.from(set)];
  }, [scanners]);

  const filteredScanners = useMemo(() => {
    if (selectedCategory === "All") return scanners;
    return scanners.filter((s) => s.category === selectedCategory);
  }, [scanners, selectedCategory]);

  const executeScanner = useCallback(async (slug: string) => {
    setActiveSlug(slug);
    setRunning(true);
    setError(null);
    try {
      const res = await runTechnicalScanner({ slug });
      setRunResult(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to run technical scanner.");
    } finally {
      setRunning(false);
    }
  }, []);

  const initialRunDone = React.useRef(false);
  useEffect(() => {
    if (scanners.length > 0 && !initialRunDone.current) {
      initialRunDone.current = true;
      let isMounted = true;
      setRunning(true);
      runTechnicalScanner({ slug: "golden-cross" })
        .then((res) => {
          if (isMounted) {
            setRunResult(res);
            setRunning(false);
          }
        })
        .catch((err: unknown) => {
          if (isMounted) {
            setError(err instanceof Error ? err.message : "Failed to run technical scanner.");
            setRunning(false);
          }
        });
      return () => {
        isMounted = false;
      };
    }
  }, [scanners]);

  const handleSort = (col: SortColumn) => {
    if (sortColumn === col) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortColumn(col);
      setSortDirection("desc");
    }
  };

  const displayedResults = useMemo(() => {
    if (!runResult?.results) return [];
    let items = [...runResult.results];
    const term = searchFilter.trim().toLowerCase();
    if (term) {
      items = items.filter((row) => {
        const symbol = String(row.symbol || "").toLowerCase();
        const name = String(row.name || "").toLowerCase();
        const sector = String(row.sector || "").toLowerCase();
        return symbol.includes(term) || name.includes(term) || sector.includes(term);
      });
    }

    if (sortColumn) {
      items.sort((a, b) => {
        const valA = (a[sortColumn] as number) ?? -Infinity;
        const valB = (b[sortColumn] as number) ?? -Infinity;
        return sortDirection === "asc" ? valA - valB : valB - valA;
      });
    }

    return items;
  }, [runResult, searchFilter, sortColumn, sortDirection]);

  // Export matched CSV
  const handleExportCsv = () => {
    if (!displayedResults || displayedResults.length === 0) return;
    const headers = ["Symbol", "Name", "Sector", "Price", "DayChangePct", "RSI_14", "SMA_50", "SMA_200", "Volume"];
    const rows = displayedResults.map((r) => [
      String(r.symbol ?? ""),
      `"${String(r.name ?? "").replace(/"/g, '""')}"`,
      `"${String(r.sector ?? "").replace(/"/g, '""')}"`,
      String(r.close ?? ""),
      String(r.day_change_pct ?? ""),
      String(r.rsi_14 ?? ""),
      String(r.sma_50 ?? ""),
      String(r.sma_200 ?? ""),
      String(r.volume ?? ""),
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${activeSlug}-technical-scan.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex flex-col gap-8" data-testid="technical-scanners-panel">
      {/* Header & Description */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <span className="flex h-2.5 w-2.5 rounded-full bg-accent animate-pulse" />
          <h2 className="font-display text-section-heading text-text-primary">
            Institutional Technical Scanners
          </h2>
        </div>
        <p className="text-body text-text-secondary max-w-4xl">
          Quantitative preset scanners calculated against daily OHLCV and indicator snapshots across the 1,000-stock universe.
          Scan for moving average crossovers, RSI extremes, volume breakout surges, and classic Japanese candlestick patterns.
        </p>
      </div>

      {/* Category Filter Chips */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar" role="tablist" aria-label="Scanner Categories">
        {categories.map((cat) => {
          const isSelected = cat === selectedCategory;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap border ${
                isSelected
                  ? "bg-accent text-accent-contrast border-accent shadow-sm"
                  : "bg-surface text-text-secondary border-border hover:border-text-secondary/40 hover:text-text-primary"
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Scanners Grid Selection */}
      {scannersResource.loading ? (
        <SkeletonLines count={3} className="h-20 w-full rounded-xl" />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
          {filteredScanners.map((sc) => {
            const isActive = sc.slug === activeSlug;
            const isLocked = !isPro && !FREE_SCANNER_SLUGS.has(sc.slug);
            const isBullish = sc.category?.toLowerCase().includes("bullish") || sc.slug.includes("golden") || sc.slug.includes("oversold");
            const isBearish = sc.category?.toLowerCase().includes("bearish") || sc.slug.includes("death") || sc.slug.includes("overbought");

            return (
              <button
                key={sc.slug}
                type="button"
                onClick={() => {
                  if (isLocked) {
                    window.location.href = "/pricing";
                    return;
                  }
                  executeScanner(sc.slug);
                }}
                className={`p-4 rounded-xl border text-left flex flex-col justify-between gap-3 transition-all ${
                  isLocked
                    ? "border-border bg-surface opacity-70"
                    : isActive
                      ? "border-accent bg-accent/5 ring-1 ring-accent shadow-sm"
                      : "border-border bg-surface hover:border-text-secondary/40 hover:bg-surface-muted/50"
                }`}
              >
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-text-primary line-clamp-1">
                      {sc.name}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {isLocked && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-accent/15 text-accent border border-accent/30">
                          PRO
                        </span>
                      )}
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                          isBullish
                            ? "bg-gain/10 text-gain border-gain/30"
                            : isBearish
                            ? "bg-loss/10 text-loss border-loss/30"
                            : "bg-surface-muted border-border text-text-secondary"
                        }`}
                      >
                        {sc.category}
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-text-secondary line-clamp-2 leading-relaxed">
                    {sc.description}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-border/40 text-[10px] font-semibold">
                  <span className={isActive && !isLocked ? "text-accent" : "text-text-secondary"}>
                    {isLocked ? "Upgrade to unlock" : isActive ? "● Active Scan" : "Click to run"}
                  </span>
                  <span className="text-accent hover:underline">
                    {isLocked ? "View plans →" : "Run Scan →"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Results Header Bar */}
      <div className="rounded-xl border border-border bg-surface p-6 flex flex-col gap-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/60 pb-4">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-3">
              <h3 className="font-display text-card-heading text-text-primary">
                {runResult?.scanner.name || "Scan Results"}
              </h3>
              {runResult && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-accent/15 text-accent border border-accent/30">
                  {runResult.total_matched} Stocks Matched
                </span>
              )}
            </div>
            {runResult && (
              <p className="text-xs text-text-secondary">
                {runResult.scanner.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              placeholder="Search matched stocks..."
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-border bg-surface text-xs text-text-primary placeholder:text-text-secondary focus:border-accent focus:outline-none w-52"
            />
            {displayedResults.length > 0 && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-surface text-xs font-semibold text-text-secondary hover:text-text-primary hover:border-text-secondary/40 transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            )}
            {activeSlug && (
              <Link
                href={`/alerts?symbol=&kind=technical_signal&scanner=${encodeURIComponent(activeSlug)}`}
                className="px-3 py-1.5 rounded-lg border border-border bg-surface-muted text-xs font-semibold text-text-secondary hover:text-text-primary hover:border-text-secondary/40 transition-colors whitespace-nowrap"
              >
                + Set Alert
              </Link>
            )}
          </div>
        </div>

        {/* Matched Stocks Sector Distribution Ribbon */}
        {displayedResults.length > 0 && (
          <div className="rounded-lg border border-border/80 bg-surface-muted/30 p-3.5 flex flex-col gap-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-text-primary uppercase tracking-wider text-[11px]">
                Sector Dispersion ({displayedResults.length} Matches)
              </span>
              <span className="text-[11px] text-text-secondary font-mono">
                Top Sector: {
                  (() => {
                    const sectorCounts: Record<string, number> = {};
                    displayedResults.forEach((r) => {
                      const s = String(r.sector || "Other");
                      sectorCounts[s] = (sectorCounts[s] || 0) + 1;
                    });
                    const top = Object.entries(sectorCounts).sort((a, b) => b[1] - a[1])[0];
                    return top ? `${top[0]} (${top[1]})` : "—";
                  })()
                }
              </span>
            </div>
            {/* Visual Sector Multi-Segment Bar */}
            <div className="h-2 w-full rounded-full bg-surface-muted overflow-hidden flex">
              {(() => {
                const sectorCounts: Record<string, number> = {};
                displayedResults.forEach((r) => {
                  const s = String(r.sector || "Other");
                  sectorCounts[s] = (sectorCounts[s] || 0) + 1;
                });
                const total = displayedResults.length;
                const colors = [
                  "bg-accent",
                  "bg-gain",
                  "bg-warning",
                  "bg-[color:var(--color-text-secondary)]",
                  "bg-loss",
                ];
                return Object.entries(sectorCounts).map(([sec, cnt], idx) => (
                  <div
                    key={sec}
                    style={{ width: `${(cnt / total) * 100}%` }}
                    className={`h-full ${colors[idx % colors.length]}`}
                    title={`${sec}: ${cnt} stocks (${Math.round((cnt / total) * 100)}%)`}
                  />
                ));
              })()}
            </div>
          </div>
        )}

        {/* Scan Results Table */}
        {running ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3">
            <span className="flex h-6 w-6 animate-spin rounded-full border-2 border-accent border-t-transparent" />
            <span className="text-xs font-semibold text-text-secondary">
              Evaluating technical predicate across universe...
            </span>
          </div>
        ) : error ? (
          <div className="p-4 rounded-lg border border-loss/30 bg-loss/10 text-xs font-semibold text-loss">
            {error}
          </div>
        ) : displayedResults.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-table-cell">
              <thead>
                <tr className="border-b border-border text-label uppercase text-text-secondary">
                  <th className="py-3 px-4 font-semibold">Company / Symbol</th>
                  <th className="py-3 px-4 font-semibold">Sector</th>
                  <th className="py-3 px-4 font-semibold text-right">
                    <button
                      type="button"
                      onClick={() => handleSort("close")}
                      className="inline-flex items-center gap-1 hover:text-text-primary uppercase"
                    >
                      Price (₹) {sortColumn === "close" && (sortDirection === "asc" ? "▲" : "▼")}
                    </button>
                  </th>
                  <th className="py-3 px-4 font-semibold text-right">
                    <button
                      type="button"
                      onClick={() => handleSort("day_change_pct")}
                      className="inline-flex items-center gap-1 hover:text-text-primary uppercase"
                    >
                      Day Change {sortColumn === "day_change_pct" && (sortDirection === "asc" ? "▲" : "▼")}
                    </button>
                  </th>
                  <th className="py-3 px-4 font-semibold text-right">
                    <button
                      type="button"
                      onClick={() => handleSort("rsi_14")}
                      className="inline-flex items-center gap-1 hover:text-text-primary uppercase"
                    >
                      RSI (14) {sortColumn === "rsi_14" && (sortDirection === "asc" ? "▲" : "▼")}
                    </button>
                  </th>
                  <th className="py-3 px-4 font-semibold text-right">
                    <button
                      type="button"
                      onClick={() => handleSort("sma_50")}
                      className="inline-flex items-center gap-1 hover:text-text-primary uppercase"
                    >
                      SMA 50 {sortColumn === "sma_50" && (sortDirection === "asc" ? "▲" : "▼")}
                    </button>
                  </th>
                  <th className="py-3 px-4 font-semibold text-right">
                    <button
                      type="button"
                      onClick={() => handleSort("sma_200")}
                      className="inline-flex items-center gap-1 hover:text-text-primary uppercase"
                    >
                      SMA 200 {sortColumn === "sma_200" && (sortDirection === "asc" ? "▲" : "▼")}
                    </button>
                  </th>
                  <th className="py-3 px-4 font-semibold text-right">
                    <button
                      type="button"
                      onClick={() => handleSort("volume")}
                      className="inline-flex items-center gap-1 hover:text-text-primary uppercase"
                    >
                      Volume {sortColumn === "volume" && (sortDirection === "asc" ? "▲" : "▼")}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {displayedResults.map((row, i) => {
                  const symbol = String(row.symbol || "");
                  const name = String(row.name || symbol);
                  const sector = String(row.sector || "—");
                  const close = typeof row.close === "number" ? row.close : null;
                  const dayChangePct = typeof row.day_change_pct === "number" ? row.day_change_pct : null;
                  const rsi14 = typeof row.rsi_14 === "number" ? row.rsi_14 : null;
                  const sma50 = typeof row.sma_50 === "number" ? row.sma_50 : null;
                  const sma200 = typeof row.sma_200 === "number" ? row.sma_200 : null;
                  const volume = typeof row.volume === "number" ? row.volume : null;

                  return (
                    <tr
                      key={`${symbol}-${i}`}
                      className="border-b border-border/40 hover:bg-surface-muted/50 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <Link
                          href={`/stocks/${createStockSlug(symbol, name)}`}
                          className="group flex items-center gap-2.5"
                        >
                          <CompanyLogo symbol={symbol} name={name} size={26} />
                          <div className="flex flex-col">
                            <span className="font-bold text-text-primary group-hover:text-accent transition-colors">
                              {name}
                            </span>
                            <span className="font-mono text-[11px] text-text-secondary">
                              {symbol}
                            </span>
                          </div>
                        </Link>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-text-secondary">
                        {sector}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-text-primary">
                        {close !== null ? `₹${formatRatio(close, 2)}` : "—"}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold">
                        {dayChangePct !== null ? (
                          <span className={dayChangePct > 0 ? "text-gain" : dayChangePct < 0 ? "text-loss" : "text-text-secondary"}>
                            {dayChangePct > 0 ? `+${formatPercent(dayChangePct)}` : formatPercent(dayChangePct)}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs text-text-primary">
                        {rsi14 !== null ? (
                          <div className="inline-flex flex-col items-end gap-1">
                            <span className={rsi14 <= 30 ? "text-gain font-bold" : rsi14 >= 70 ? "text-loss font-bold" : "text-text-primary"}>
                              {formatRatio(rsi14, 1)}
                            </span>
                            <div className="w-12 h-1 rounded-full bg-surface-muted overflow-hidden relative">
                              <div
                                style={{ width: `${Math.min(100, Math.max(0, rsi14))}%` }}
                                className={`h-full rounded-full ${rsi14 <= 30 ? "bg-gain" : rsi14 >= 70 ? "bg-loss" : "bg-accent"}`}
                              />
                            </div>
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs text-text-secondary">
                        {sma50 !== null ? (
                          <div className="inline-flex flex-col items-end">
                            <span className="text-text-primary font-medium">₹{formatRatio(sma50, 1)}</span>
                            {close !== null && (
                              <span className={`text-[10px] ${close >= sma50 ? "text-gain" : "text-loss"}`}>
                                {close >= sma50 ? `+${formatPercent(((close - sma50) / sma50) * 100)}` : formatPercent(((close - sma50) / sma50) * 100)}
                              </span>
                            )}
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs text-text-secondary">
                        {sma200 !== null ? (
                          <div className="inline-flex flex-col items-end">
                            <span className="text-text-primary font-medium">₹{formatRatio(sma200, 1)}</span>
                            {close !== null && (
                              <span className={`text-[10px] ${close >= sma200 ? "text-gain" : "text-loss"}`}>
                                {close >= sma200 ? `+${formatPercent(((close - sma200) / sma200) * 100)}` : formatPercent(((close - sma200) / sma200) * 100)}
                              </span>
                            )}
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs text-text-secondary">
                        {volume !== null ? volume.toLocaleString("en-IN") : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-12 text-center text-xs text-text-secondary border border-dashed border-border rounded-xl">
            No universe stocks currently match the &ldquo;{runResult?.scanner.name}&rdquo; technical criteria.
          </div>
        )}
      </div>
    </div>
  );
}
