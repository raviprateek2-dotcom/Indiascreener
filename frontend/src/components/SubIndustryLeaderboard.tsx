'use client';

import React, { useMemo, useState } from 'react';
import { CompanyLogo } from './CompanyLogo';
import { getSubIndustryForSymbol, TAXONOMY } from '@/lib/subIndustryTaxonomy';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface PeerMetrics {
  symbol: string;
  companyName: string;
  /** Return on Capital Employed (%) */
  roce: number | null;
  /** 3-Year Revenue CAGR (%) */
  revenueCagr3y: number | null;
  /** Operating Profit Margin (%) */
  opm: number | null;
  /** Price-to-Earnings ratio */
  pe: number | null;
  /** Market Capitalisation (₹ Cr) */
  marketCap: number | null;
}

type SortKey = 'roce' | 'revenueCagr3y' | 'opm' | 'pe' | 'marketCap';

interface Props {
  /** The focal company's NSE symbol */
  symbol: string;
  /** Human-readable company name */
  companyName?: string;
  /**
   * Peer list with metrics. In production this is fetched from
   * /api/stocks/[symbol]/peers?metrics=roce,revenueCagr3y,opm,pe,marketCap
   * This component accepts it as a prop so it stays decoupled from the data layer.
   */
  peers: PeerMetrics[];
  className?: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmt(val: number | null, suffix = '%', decimals = 1): string {
  if (val === null) return '—';
  return `${val.toFixed(decimals)}${suffix}`;
}

function fmtCr(val: number | null): string {
  if (val === null) return '—';
  if (val >= 1_00_000) return `₹${(val / 1_00_000).toFixed(2)}L Cr`;
  if (val >= 1_000) return `₹${(val / 1_000).toFixed(2)}K Cr`;
  return `₹${val.toFixed(0)} Cr`;
}

function rankColorClass(rank: number, total: number, lowerIsBetter = false): string {
  const pct = rank / total;
  if (lowerIsBetter) {
    if (pct <= 0.33) return 'text-gain';
    if (pct <= 0.66) return 'text-text-secondary';
    return 'text-loss';
  }
  if (pct <= 0.33) return 'text-gain';
  if (pct <= 0.66) return 'text-text-secondary';
  return 'text-loss';
}

// Sort peers, putting nulls last
function sortPeers(peers: PeerMetrics[], key: SortKey, asc: boolean): PeerMetrics[] {
  return [...peers].sort((a, b) => {
    const av = a[key];
    const bv = b[key];
    if (av === null && bv === null) return 0;
    if (av === null) return 1;
    if (bv === null) return -1;
    return asc ? av - bv : bv - av;
  });
}

// ─── Column Config ────────────────────────────────────────────────────────────

interface Column {
  key: SortKey;
  label: string;
  defaultAsc: boolean; // true = ascending by default (lower is better)
  render: (p: PeerMetrics) => string;
  tooltip: string;
}

const COLUMNS: Column[] = [
  {
    key: 'roce',
    label: 'ROCE %',
    defaultAsc: false,
    render: (p) => fmt(p.roce),
    tooltip: 'Return on Capital Employed — higher is better.',
  },
  {
    key: 'revenueCagr3y',
    label: '3Y Rev CAGR',
    defaultAsc: false,
    render: (p) => fmt(p.revenueCagr3y),
    tooltip: '3-Year compounded annual revenue growth rate — higher is better.',
  },
  {
    key: 'opm',
    label: 'OPM %',
    defaultAsc: false,
    render: (p) => fmt(p.opm),
    tooltip: 'Operating Profit Margin — higher is better.',
  },
  {
    key: 'pe',
    label: 'P/E',
    defaultAsc: true,
    render: (p) => fmt(p.pe, 'x', 1),
    tooltip: 'Price-to-Earnings ratio — lower may indicate relative value.',
  },
  {
    key: 'marketCap',
    label: 'Mkt Cap',
    defaultAsc: false,
    render: (p) => fmtCr(p.marketCap),
    tooltip: 'Market capitalisation in ₹ Crores.',
  },
];

// ─── Component ────────────────────────────────────────────────────────────────

export default function SubIndustryLeaderboard({
  symbol,
  companyName,
  peers,
  className = '',
}: Props) {
  const [sortKey, setSortKey] = useState<SortKey>('roce');
  const [sortAsc, setSortAsc] = useState(false);

  // Resolve taxonomy breadcrumb for the focal symbol
  const taxonomy = useMemo(() => getSubIndustryForSymbol(symbol), [symbol]);

  // Derive sub-industry description from taxonomy
  const subIndustryMeta = useMemo(() => {
    if (!taxonomy) return null;
    for (const sector of TAXONOMY) {
      for (const industry of sector.industries) {
        const si = industry.subIndustries.find(
          (s) => s.slug === taxonomy.subIndustrySlug
        );
        if (si) return si;
      }
    }
    return null;
  }, [taxonomy]);

  const sorted = useMemo(
    () => sortPeers(peers, sortKey, sortAsc),
    [peers, sortKey, sortAsc]
  );

  // Per-column rank maps (for colour-coding)
  const rankMaps = useMemo(() => {
    const maps: Partial<Record<SortKey, Map<string, number>>> = {};
    for (const col of COLUMNS) {
      const nonNull = peers
        .filter((p) => p[col.key] !== null)
        .sort((a, b) => {
          const av = a[col.key] as number;
          const bv = b[col.key] as number;
          return col.defaultAsc ? av - bv : bv - av;
        });
      const m = new Map<string, number>();
      nonNull.forEach((p, i) => m.set(p.symbol, i + 1));
      maps[col.key] = m;
    }
    return maps;
  }, [peers]);

  function handleSort(col: Column) {
    if (sortKey === col.key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(col.key);
      setSortAsc(col.defaultAsc);
    }
  }

  const sortIcon = (col: Column) => {
    if (sortKey !== col.key) return <span aria-hidden="true" className="opacity-30">↕</span>;
    return <span aria-hidden="true">{sortAsc ? '↑' : '↓'}</span>;
  };

  return (
    <section
      className={`rounded-xl border border-border bg-surface p-4 ${className}`}
      aria-label="Sub-Industry Peer Leaderboard"
    >
      {/* Header */}
      <div className="mb-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-heading font-semibold text-text-primary">
            Sub-Industry Peer Leaderboard
          </h2>
          {taxonomy && (
            <nav aria-label="Taxonomy breadcrumb" className="flex items-center gap-1 text-caption text-text-secondary">
              <span>{taxonomy.sectorLabel}</span>
              <span aria-hidden="true">›</span>
              <span>{taxonomy.industryLabel}</span>
              <span aria-hidden="true">›</span>
              <span className="font-medium text-accent">{taxonomy.subIndustryLabel}</span>
            </nav>
          )}
        </div>
        {subIndustryMeta && (
          <p className="mt-1 text-caption text-text-secondary">
            {subIndustryMeta.description}
          </p>
        )}
        <p className="mt-1 text-caption text-text-secondary">
          Ranking {peers.length} listed peers for {companyName ?? symbol} by key profitability and valuation metrics. Click a column header to re-sort. Colour coding: <span className="text-gain font-medium">top third</span> / <span className="text-text-secondary">middle</span> / <span className="text-loss font-medium">bottom third</span>.
        </p>
      </div>

      {/* Leaderboard Table */}
      <div className="overflow-x-auto -mx-1">
        <table className="w-full text-sm" role="table">
          <thead>
            <tr className="border-b border-border">
              <th
                scope="col"
                className="py-2 pl-1 pr-3 text-left text-caption font-semibold text-text-secondary uppercase tracking-wide w-8"
              >
                #
              </th>
              <th
                scope="col"
                className="py-2 pr-4 text-left text-caption font-semibold text-text-secondary uppercase tracking-wide"
              >
                Company
              </th>
              {COLUMNS.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className="py-2 px-3 text-right text-caption font-semibold text-text-secondary uppercase tracking-wide cursor-pointer select-none hover:text-accent transition-colors"
                  onClick={() => handleSort(col)}
                  title={col.tooltip}
                  aria-sort={
                    sortKey === col.key
                      ? sortAsc
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                >
                  <span className="flex items-center justify-end gap-1">
                    {col.label}
                    {sortIcon(col)}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((peer, idx) => {
              const isFocal = peer.symbol === symbol;
              return (
                <tr
                  key={peer.symbol}
                  className={`border-b border-border last:border-0 transition-colors ${
                    isFocal
                      ? 'bg-accent/8 font-semibold'
                      : 'hover:bg-surface-hover'
                  }`}
                  aria-current={isFocal ? 'true' : undefined}
                >
                  {/* Rank */}
                  <td className="py-2.5 pl-1 pr-3 text-caption text-text-secondary tabular-nums">
                    {idx + 1}
                  </td>
                  {/* Company */}
                  <td className="py-2.5 pr-4">
                    <div className="flex items-center gap-2.5">
                      <CompanyLogo symbol={peer.symbol} name={peer.companyName} size={24} />
                      <div className="flex flex-col">
                        <span className={`text-sm ${isFocal ? 'text-accent' : 'text-text-primary'}`}>
                          {peer.companyName}
                        </span>
                        <span className="text-caption text-text-secondary">{peer.symbol}</span>
                      </div>
                    </div>
                  </td>
                  {/* Metric columns */}
                  {COLUMNS.map((col) => {
                    const rankMap = rankMaps[col.key];
                    const rank = rankMap?.get(peer.symbol) ?? null;
                    const colorClass = rank !== null
                      ? rankColorClass(rank, peers.length, col.defaultAsc)
                      : 'text-text-secondary';
                    return (
                      <td
                        key={col.key}
                        className={`py-2.5 px-3 text-right tabular-nums font-medium ${colorClass}`}
                      >
                        {col.render(peer)}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
            {peers.length === 0 && (
              <tr>
                <td
                  colSpan={COLUMNS.length + 2}
                  className="py-10 text-center text-caption text-text-secondary"
                >
                  No peer data available. Peer metrics are sourced from the backend ingestion pipeline.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Footer disclaimer */}
      <p className="mt-3 text-caption text-text-secondary border-t border-border pt-3">
        Sub-industry classification uses a proprietary 3-tier taxonomy (Sector → Industry → Sub-Industry). Metrics are trailing twelve-month (TTM) or most recent available annual data. This leaderboard is for informational and comparative purposes only — not a buy or sell recommendation per SEBI guidelines.
      </p>
    </section>
  );
}
