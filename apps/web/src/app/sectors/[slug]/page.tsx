'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useAppSettings } from '@/components/Providers';
import { Card, ChartFrame, ErrorState, MetricTile, Skeleton } from '@/components/Primitives';
import { formatCurrencyCr, formatNumber } from '@/lib/format';

interface SectorDetailResponse {
  sector: string;
  slug: string;
  page?: number;
  limit?: number;
  totalCompanies?: number;
  totalPages?: number;
  summary: {
    company_count: number;
    total_market_cap: string | number;
    median_pe: string | number | null;
    median_pb: string | number | null;
    median_roe: string | number | null;
    median_roce: string | number | null;
    median_div_yield: string | number | null;
    value_count: number;
    high_roe_count: number;
  } | null;
  companies: Array<Record<string, any>>;
}

export default function SectorStudyPage() {
  const params = useParams<{ slug: string }>();
  const slug = String(params?.slug || '');
  const { grouping } = useAppSettings();
  const [page, setPage] = useState(1);

  const q = useQuery({
    queryKey: ['sector-detail', slug, page],
    enabled: Boolean(slug),
    queryFn: async () => {
      const r = await fetch(`/api/v1/companies/sectors/${encodeURIComponent(slug)}?page=${page}&limit=50`);
      if (!r.ok) throw new Error(`Sector not found (${r.status})`);
      return r.json() as Promise<SectorDetailResponse>;
    },
  });

  if (q.isLoading) {
    return <div className="container" style={{ paddingTop: 32 }}><Skeleton height={360} /></div>;
  }
  if (q.isError || !q.data) {
    return (
      <div className="container" style={{ paddingTop: 32 }}>
        <ErrorState message={(q.error as Error)?.message || 'Failed to load sector'} onRetry={() => q.refetch()} />
      </div>
    );
  }

  const { sector, summary, companies, totalCompanies, totalPages } = q.data;
  const totalCount = totalCompanies ?? summary?.company_count ?? companies.length;
  const pagesCount = totalPages ?? 1;
  const top10 = companies.slice(0, 10);
  const maxMcap = Math.max(1, ...top10.map((c) => Number(c.market_cap || 0)));

  return (
    <div className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
      <div style={{ marginBottom: 16 }}>
        <Link href="/sectors" style={{ fontSize: 13, color: 'var(--accent)', textDecoration: 'none' }}>
          ← All Sectoral Heatmaps
        </Link>
        <h1 className="serif-title" style={{ fontSize: 32, margin: '6px 0 4px' }}>
          {sector} — Sector Study
        </h1>
        <p style={{ color: 'var(--muted)', margin: 0 }}>
          Outlier-filtered sector medians and top {companies.length} constituents by market capitalisation.
        </p>
      </div>

      {summary && (
        <div className="grid-3 section-gap">
          <MetricTile label="Companies" value={String(summary.company_count)} source="Core DB" asOf="Latest" />
          <MetricTile label="Total Market Cap" value={formatCurrencyCr(Number(summary.total_market_cap || 0), grouping)} source="NSE/BSE" asOf="Latest EOD" />
          <MetricTile label="Median P/E" value={summary.median_pe != null ? Number(summary.median_pe).toFixed(1) : '—'} source="XBRL TTM" asOf="Latest" />
          <MetricTile label="Median P/B" value={summary.median_pb != null ? Number(summary.median_pb).toFixed(2) : '—'} source="XBRL" asOf="Latest" />
          <MetricTile label="Median ROE" value={summary.median_roe != null ? `${Number(summary.median_roe).toFixed(1)}%` : '—'} source="XBRL" asOf="Latest" />
          <MetricTile label="High ROE (≥15%) / Value (P/E ≤20)" value={`${summary.high_roe_count} / ${summary.value_count}`} source="Screener" asOf="Latest" />
        </div>
      )}

      {top10.length > 0 && (
        <div style={{ marginTop: 18 }}>
          <ChartFrame
            title={`Top 10 ${sector} Leaders by Market Capitalisation`}
            takeaway={`Largest constituent: ${top10[0]?.name || top10[0]?.symbol} (${formatCurrencyCr(Number(top10[0]?.market_cap || 0), grouping)})`}
            source="NSE / BSE EOD"
            asOf="Latest"
            csvFilename={`${slug}-top10.csv`}
            headers={['Symbol', 'Name', 'Price', 'Market Cap Cr', 'P/E', 'P/B', 'ROE %']}
            rows={companies.map((c) => [c.symbol, c.name, c.current_price, c.market_cap, c.pe_ratio, c.price_to_book, c.roe])}
          >
            <div style={{ display: 'grid', gap: 8 }}>
              {top10.map((c) => {
                const mcap = Number(c.market_cap || 0);
                const pct = Math.max(4, Math.round((mcap / maxMcap) * 100));
                return (
                  <div key={c.symbol} style={{ display: 'grid', gridTemplateColumns: '110px 1fr 120px', alignItems: 'center', gap: 10 }}>
                    <Link href={`/company/${c.symbol}`} className="mono" style={{ fontWeight: 700, color: 'var(--accent)', fontSize: 12, textDecoration: 'none' }}>
                      {c.symbol}
                    </Link>
                    <div style={{ height: 12, background: 'var(--surface)', borderRadius: 6, overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: 'var(--accent)', borderRadius: 6 }} />
                    </div>
                    <span className="mono num" style={{ fontSize: 12, textAlign: 'right' }}>
                      {formatCurrencyCr(mcap, grouping)}
                    </span>
                  </div>
                );
              })}
            </div>
          </ChartFrame>
        </div>
      )}

      <div style={{ marginTop: 20 }}>
        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
            <h2 className="serif-title" style={{ margin: 0, fontSize: 20 }}>
              Constituents ({totalCount})
            </h2>
            {pagesCount > 1 && (
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
                <button
                  type="button"
                  className="btn-chip"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  ← Previous
                </button>
                <span className="mono" style={{ color: 'var(--muted)' }}>
                  Page {page} of {pagesCount}
                </span>
                <button
                  type="button"
                  className="btn-chip"
                  disabled={page >= pagesCount}
                  onClick={() => setPage((p) => Math.min(pagesCount, p + 1))}
                >
                  Next →
                </button>
              </div>
            )}
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Symbol</th>
                  <th>Company</th>
                  <th>Industry</th>
                  <th className="num">Price ₹</th>
                  <th className="num">MCap Cr</th>
                  <th className="num">P/E</th>
                  <th className="num">P/B</th>
                  <th className="num">ROE %</th>
                  <th className="num">ROCE %</th>
                </tr>
              </thead>
              <tbody>
                {companies.map((c) => (
                  <tr key={c.symbol}>
                    <td>
                      <Link href={`/company/${c.symbol}`} className="mono" style={{ fontWeight: 700, color: 'var(--accent)', textDecoration: 'none' }}>
                        {c.symbol}
                      </Link>
                    </td>
                    <td>{c.name}</td>
                    <td style={{ fontSize: 12, color: 'var(--muted)' }}>{c.industry || '—'}</td>
                    <td className="num mono">{formatNumber(c.current_price, grouping, 2)}</td>
                    <td className="num mono">{formatNumber(c.market_cap, grouping, 0)}</td>
                    <td className="num mono">{c.pe_ratio != null ? Number(c.pe_ratio).toFixed(1) : '—'}</td>
                    <td className="num mono">{c.price_to_book != null ? Number(c.price_to_book).toFixed(2) : '—'}</td>
                    <td className="num mono">{c.roe != null ? `${Number(c.roe).toFixed(1)}%` : '—'}</td>
                    <td className="num mono">{c.roce != null ? `${Number(c.roce).toFixed(1)}%` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
