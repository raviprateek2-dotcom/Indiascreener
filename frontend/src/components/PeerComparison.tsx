"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { GitCompare } from "lucide-react";

import { EM_DASH, formatIndianCurrencyScaled, formatMetricValue, formatRatio } from "@/lib/format";
import { createStockSlug } from "@/lib/slugify";
import { CompanyLogo } from "./CompanyLogo";
import { useWorkspaceTabs } from "./workspace/WorkspaceTabsContext";
import type { Peer, PeerPercentile } from "@/lib/types";

function PercentileBar({ percentile }: { percentile: PeerPercentile }) {
  const pct = Math.max(0, Math.min(100, percentile.percentile));
  return (
    <div className="flex flex-col gap-1.5 p-3 rounded-lg border border-border bg-surface-muted/30">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold text-text-primary">{percentile.display_name}</span>
        <span className="tabular-nums font-mono text-xs font-bold text-accent">
          {formatMetricValue(percentile.value, percentile.unit)}
        </span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-border/60 overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-accent to-gain-strong transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-[11px] text-text-secondary">
        Beats {Math.round(percentile.percentile)}% of {percentile.peer_count} industry peers · median {formatMetricValue(percentile.peer_median, percentile.unit)}
      </span>
    </div>
  );
}

function PeerPercentileBands({ percentiles }: { percentiles: PeerPercentile[] }) {
  if (percentiles.length === 0) {
    return null;
  }
  return (
    <div
      className="grid grid-cols-1 gap-3.5 rounded-xl border border-border bg-surface p-4 sm:grid-cols-2 shadow-xs"
      aria-label="Percentile position among industry peers, one metric at a time"
    >
      {percentiles.map((p) => (
        <PercentileBar key={p.metric} percentile={p} />
      ))}
    </div>
  );
}

function Cell({ value }: { value: string }) {
  return (
    <td
      className={[
        "px-4 py-2.5 text-right tabular-nums font-mono text-xs",
        value === EM_DASH ? "text-text-secondary" : "text-text-primary",
      ].join(" ")}
    >
      {value}
    </td>
  );
}

type SortField = "market_cap" | "pe" | "ptb";

export function PeerComparison({
  peers,
  industry,
  percentiles,
}: {
  peers: Peer[];
  industry: string | null;
  percentiles: PeerPercentile[];
}) {
  const { openTab } = useWorkspaceTabs();
  const [sortField, setSortField] = useState<SortField>("market_cap");
  const [sortAsc, setSortAsc] = useState<boolean>(false);

  const sortedPeers = useMemo(() => {
    if (!peers || peers.length === 0) return [];
    return [...peers].sort((a, b) => {
      const aVal = a[sortField] ?? -Infinity;
      const bVal = b[sortField] ?? -Infinity;
      if (sortAsc) {
        return aVal > bVal ? 1 : -1;
      }
      return aVal < bVal ? 1 : -1;
    });
  }, [peers, sortField, sortAsc]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  const compareSymbols = (peers || []).slice(0, 4).map((p) => p.symbol).join(",");
  const compareHref = `/compare?symbols=${compareSymbols}`;

  return (
    <section className="flex flex-col gap-5 pt-0" aria-labelledby="peers-heading">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-3">
        <div>
          <h2 id="peers-heading" className="font-display text-section-heading text-text-primary">
            Industry Peer Group &amp; Valuation Spread
          </h2>
          <p className="text-xs text-text-secondary mt-0.5">
            Compare valuation multiples and market cap relative to sector competitors
          </p>
        </div>

        <div className="flex items-center gap-2">
          {industry && (
            <span className="text-xs font-semibold uppercase px-2.5 py-1 rounded bg-surface-muted border border-border text-text-secondary">
              {industry}
            </span>
          )}
          {peers.length > 0 && (
            <Link
              href={compareHref}
              className="inline-flex items-center gap-1.5 rounded-lg border border-accent/40 bg-accent/10 px-3 py-1 text-xs font-bold text-accent hover:bg-accent hover:text-accent-contrast transition-all press-scale"
            >
              <GitCompare className="w-3.5 h-3.5" />
              <span>Compare Peers in Studio</span>
            </Link>
          )}
        </div>
      </div>

      {peers.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-5 text-sm text-text-secondary">
          <p className="font-medium text-text-primary mb-1">No Industry Peers Found</p>
          <p className="text-xs">
            {industry
              ? `No other company in our universe is listed under ${industry}.`
              : "No industry classification is recorded for this company."}
          </p>
        </div>
      ) : (
        <>
          <PeerPercentileBands percentiles={percentiles} />

          <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-xs">
            <table className="w-full min-w-max border-collapse text-xs">
              <thead className="bg-surface-muted border-b border-border text-text-secondary">
                <tr>
                  <th scope="col" className="py-3 px-4 text-left font-semibold uppercase">
                    Company
                  </th>
                  <th
                    scope="col"
                    onClick={() => handleSort("market_cap")}
                    className="px-4 py-3 text-right font-semibold uppercase cursor-pointer hover:text-text-primary select-none"
                  >
                    Market Cap {sortField === "market_cap" ? (sortAsc ? "▲" : "▼") : ""}
                  </th>
                  <th
                    scope="col"
                    onClick={() => handleSort("pe")}
                    className="px-4 py-3 text-right font-semibold uppercase cursor-pointer hover:text-text-primary select-none"
                  >
                    P/E {sortField === "pe" ? (sortAsc ? "▲" : "▼") : ""}
                  </th>
                  <th
                    scope="col"
                    onClick={() => handleSort("ptb")}
                    className="px-4 py-3 text-right font-semibold uppercase cursor-pointer hover:text-text-primary select-none"
                  >
                    P/B {sortField === "ptb" ? (sortAsc ? "▲" : "▼") : ""}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40 bg-surface">
                {sortedPeers.map((peer) => (
                  <tr key={peer.symbol} className="hover:bg-base/30 transition-colors">
                    <th scope="row" className="py-2.5 px-4 text-left font-normal">
                      <div className="flex items-center gap-2.5">
                        <CompanyLogo symbol={peer.symbol} name={peer.name} size={22} />
                        <Link
                          href={`/stocks/${createStockSlug(peer.symbol, peer.name)}`}
                          onClick={(e) => {
                            e.preventDefault();
                            openTab({
                              href: `/stocks/${createStockSlug(peer.symbol, peer.name)}`,
                              title: peer.symbol,
                              subtitle: peer.name,
                              symbol: peer.symbol,
                              iconType: "stock",
                            });
                          }}
                          className="font-semibold text-text-primary hover:text-accent transition-colors text-left"
                          title={`Open ${peer.symbol} in Workspace Tab`}
                        >
                          {peer.name}
                        </Link>
                        <span className="font-mono text-[10px] text-text-secondary px-1.5 py-0.2 rounded bg-surface-muted border border-border/60">
                          {peer.symbol}
                        </span>
                      </div>
                    </th>
                    <Cell value={formatIndianCurrencyScaled(peer.market_cap)} />
                    <Cell value={formatRatio(peer.pe)} />
                    <Cell value={formatRatio(peer.ptb)} />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-[11px] text-text-secondary leading-relaxed">
            Peers are chosen strictly by industry classification. A classification doesn&apos;t always describe what a company actually competes in, but gives an objective starting point across the universe.
          </p>
        </>
      )}
    </section>
  );
}

