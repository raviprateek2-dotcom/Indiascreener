'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAppSettings } from '@/components/Providers';
import { formatNumber } from '@/lib/format';
import { Card, DataTable, ErrorState, PageHeroBand, Skeleton, Tag } from '@/components/Primitives';
import { getSectorVisualTheme } from '@/lib/visualThemes';

function normalizeClientName(name: string): string {
  return name.replace(/\s+\.\s*/g, '. ').replace(/\s+/g, ' ').trim();
}

export default function MarketsPage() {
  const { grouping } = useAppSettings();
  const [query, setQuery] = useState('');
  const [dealSide, setDealSide] = useState<'ALL' | 'BUY' | 'SELL'>('ALL');
  const [sectionView, setSectionView] = useState<'all' | 'filings' | 'deals' | 'investors'>('all');

  const feedQ = useQuery({ queryKey: ['markets-feed'], queryFn: () => api.getFeed(20) });
  const dealsQ = useQuery({ queryKey: ['markets-deals'], queryFn: api.getBulkDeals });
  const investorsQ = useQuery({
    queryKey: ['super-investors'],
    queryFn: async () => {
      const r = await fetch('/api/v1/companies/intel/super-investors');
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<Array<{
        id: number;
        name: string;
        portfolio_value_cr: string | number;
        num_stocks: number;
        style?: string;
        description?: string;
        holdings: Array<{ symbol: string; name: string; holding_percent: string | number; value_cr: string | number }>;
      }>>;
    },
  });
  const indicesQ = useQuery({
    queryKey: ['markets-indices'],
    queryFn: async () => {
      const r = await fetch('/api/v1/companies/market/indices');
      if (!r.ok) return [];
      const j = (await r.json()) as
        | Array<{ symbol: string; name: string; value: number; change?: number; percentChange?: number; change_points?: number; change_percent?: number }>
        | { indices?: Array<{ symbol: string; name: string; value: number; change?: number; percentChange?: number }>; allIndices?: Array<{ symbol: string; name: string; value: number; change?: number; percentChange?: number }> };
      return Array.isArray(j) ? j : (j.indices || j.allIndices || []);
    },
    refetchInterval: 30_000,
  });

  const sectorsQ = useQuery({
    queryKey: ['markets-sectors'],
    queryFn: async () => {
      const r = await fetch('/api/v1/companies/sectors/all');
      if (!r.ok) return [];
      return r.json() as Promise<Array<{ sector: string; company_count: number; avg_pe: string | null; avg_roe: string | null; topCompanies?: Array<{ symbol: string; name: string }> }>>;
    },
  });

  const qLower = query.trim().toLowerCase();

  const filteredFeed = useMemo(
    () =>
      (feedQ.data || []).filter((f) => {
        if (!qLower) return true;
        return (
          f.symbol.toLowerCase().includes(qLower) ||
          f.title.toLowerCase().includes(qLower) ||
          (f.category || '').toLowerCase().includes(qLower)
        );
      }),
    [feedQ.data, qLower],
  );

  const filteredDeals = useMemo(
    () =>
      (dealsQ.data || [])
        .map((d) => ({ ...d, client_name: normalizeClientName(d.client_name) }))
        .filter((d) => {
          if (dealSide !== 'ALL' && d.deal_type.toUpperCase() !== dealSide) return false;
          if (!qLower) return true;
          return d.symbol.toLowerCase().includes(qLower) || d.client_name.toLowerCase().includes(qLower);
        }),
    [dealsQ.data, dealSide, qLower],
  );

  return (
    <div className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
      <PageHeroBand
        title="Markets: Sectors, Disclosures & Bulk Deals"
        subtitle="Live market indices, sector valuation snapshot, dated end-of-day filings, and exchange bulk/block deals."
        pills={['Live Indices', 'NSE / BSE EOD', 'Bulk & Block Deals', 'Sector Medians']}
        motif="bolt"
      />

      {indicesQ.data && indicesQ.data.length > 0 && (
        <section className="section-gap">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
            <h2 className="serif-title" style={{ fontSize: 20, margin: 0 }}>Market Indices</h2>
            <span className="mono" style={{ fontSize: 11, color: 'var(--positive)', fontWeight: 700 }}>● Auto-refresh 30s</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10 }}>
            {indicesQ.data.slice(0, 6).map((idx: any) => {
              const chg = Number(idx.percentChange ?? idx.change_percent ?? 0);
              const pts = Number(idx.change ?? idx.change_points ?? 0);
              return (
                <Card key={idx.symbol} surface>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--muted)' }}>{idx.name || idx.symbol}</div>
                  <div className="mono num" style={{ fontSize: 18, fontWeight: 800, marginTop: 4 }}>
                    {formatNumber(idx.value, grouping, 2)}
                  </div>
                  <div className="mono num" style={{ fontSize: 12, fontWeight: 700, marginTop: 2, color: chg >= 0 ? 'var(--positive)' : 'var(--negative)' }}>
                    {chg >= 0 ? '▲ +' : '▼ '}
                    {pts.toFixed(2)} ({chg >= 0 ? '+' : ''}{chg.toFixed(2)}%)
                  </div>
                </Card>
              );
            })}
          </div>
        </section>
      )}

      {sectorsQ.data && sectorsQ.data.length > 0 && (
        <section className="section-gap">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
            <h2 className="serif-title" style={{ fontSize: 20, margin: 0 }}>Sector Snapshot</h2>
            <Link href="/sectors" style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 600, textDecoration: 'none' }}>
              Sectoral Heatmap &amp; Study →
            </Link>
          </div>
          <div className="grid-3">
            {sectorsQ.data.slice(0, 6).map((sec) => {
              const { theme, motif } = getSectorVisualTheme(sec.sector);
              return (
              <Card key={sec.sector} surface theme={theme} motif={motif}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginBottom: 6 }}>
                  <strong style={{ fontSize: 14 }}>{sec.sector}</strong>
                  <span className="mono" style={{ fontSize: 11, color: 'var(--muted)' }}>{sec.company_count} cos</span>
                </div>
                <div style={{ display: 'flex', gap: 14, fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>
                  <span>Median P/E: <strong className="mono">{sec.avg_pe ? Number(sec.avg_pe).toFixed(1) : '—'}</strong></span>
                  <span>ROE: <strong className="mono">{sec.avg_roe ? `${Number(sec.avg_roe).toFixed(1)}%` : '—'}</strong></span>
                </div>
                {sec.topCompanies && sec.topCompanies.length > 0 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {sec.topCompanies.slice(0, 3).map((tc) => (
                      <Link key={tc.symbol} href={`/company/${tc.symbol}`} className="btn-chip mono" style={{ textDecoration: 'none', fontSize: 11 }}>
                        {tc.symbol}
                      </Link>
                    ))}
                  </div>
                )}
              </Card>
              );
            })}
          </div>
        </section>
      )}

      <Card className="section-gap">
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="search"
            aria-label="Filter filings and bulk deals"
            placeholder="Filter by symbol, client or title..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ height: 38, padding: '0 12px', border: '1px solid var(--border-strong)', borderRadius: 6, background: 'var(--bg)', color: 'var(--text)', minWidth: 220, flex: '1 1 220px' }}
          />
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {(['all', 'filings', 'deals', 'investors'] as const).map((s) => (
              <button key={s} type="button" className={`btn-chip ${sectionView === s ? 'active' : ''}`} onClick={() => setSectionView(s)}>
                {s === 'all' ? 'All Sections' : s === 'filings' ? 'Filings' : s === 'deals' ? 'Bulk Deals' : 'Super-Investors'}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {(['ALL', 'BUY', 'SELL'] as const).map((side) => (
              <button key={side} type="button" className={`btn-chip ${dealSide === side ? 'active' : ''}`} onClick={() => setDealSide(side)}>
                {side === 'ALL' ? 'All Sides' : side}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {(sectionView === 'all' || sectionView === 'filings') && (
        <section className="section-gap">
          <h2 className="serif-title" style={{ fontSize: 22, marginBottom: 12 }}>
            Exchange Filings ({filteredFeed.length})
          </h2>
          {feedQ.isLoading ? <Skeleton height={160} /> : feedQ.isError ? <ErrorState message={feedQ.error.message} /> : (
            <Card>
              {filteredFeed.length === 0 ? (
                <p style={{ margin: 0, color: 'var(--muted)' }}>No filings match your filter.</p>
              ) : (
                filteredFeed.map((f, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--border)', gap: 12 }}>
                    <div>
                      <Tag>{f.category || 'FILING'} | {f.date.slice(0, 10)}</Tag>{' '}
                      <Link href={`/company/${f.symbol}`} className="mono" style={{ fontWeight: 700, color: 'var(--accent)' }}>{f.symbol}</Link>{' '}
                      <span>{f.title}</span>
                    </div>
                  </div>
                ))
              )}
            </Card>
          )}
        </section>
      )}

      {(sectionView === 'all' || sectionView === 'deals') && (
        <section className="section-gap">
          <h2 className="serif-title" style={{ fontSize: 22, marginBottom: 12 }}>
            Bulk &amp; Block Deals ({filteredDeals.length})
          </h2>
          {dealsQ.isLoading ? <Skeleton height={160} /> : dealsQ.isError ? <ErrorState message={dealsQ.error.message} /> : (
            <DataTable
              data={filteredDeals}
              columns={[
                { header: 'Symbol', accessorKey: 'symbol', cell: (i) => <Link href={`/company/${String(i.getValue())}`} className="mono" style={{ fontWeight: 700, color: 'var(--accent)' }}>{String(i.getValue())}</Link> },
                { header: 'Date', accessorKey: 'deal_date', cell: (i) => <span className="mono">{String(i.getValue()).slice(0, 10)}</span> },
                { header: 'Client', accessorKey: 'client_name' },
                { header: 'Type', accessorKey: 'deal_type' },
                { header: 'Qty', accessorKey: 'quantity', cell: (i) => <div className="mono num" style={{ textAlign: 'right' }}>{formatNumber(i.getValue() as number, grouping, 0)}</div> },
                { header: 'Value Cr', accessorKey: 'value_cr', cell: (i) => <div className="mono num" style={{ textAlign: 'right' }}>{formatNumber(i.getValue() as number, grouping, 2)}</div> },
              ]}
            />
          )}
        </section>
      )}
      {(sectionView === 'all' || sectionView === 'investors') && (
        <section className="section-gap">
          <h2 className="serif-title" style={{ fontSize: 22, marginBottom: 12 }}>
            Super-Investors Smart Money ({investorsQ.data?.length ?? 0})
          </h2>
          {investorsQ.isLoading ? (
            <Skeleton height={160} />
          ) : investorsQ.isError ? (
            <ErrorState message={(investorsQ.error as Error).message} />
          ) : (
            <div className="grid-2">
              {(investorsQ.data || []).slice(0, 8).map((inv) => (
                <Card key={inv.id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginBottom: 6 }}>
                    <strong style={{ fontSize: 16 }}>{inv.name}</strong>
                    <span className="mono" style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 700 }}>
                      ₹{formatNumber(Number(inv.portfolio_value_cr || 0), grouping, 0)} Cr
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 10 }}>
                    {inv.style || 'Public Equity Portfolio'} · {inv.num_stocks || inv.holdings.length} disclosed holdings
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {inv.holdings.length > 0 ? (
                      inv.holdings.slice(0, 6).map((h) => (
                        <Link
                          key={h.symbol}
                          href={`/company/${encodeURIComponent(h.symbol)}`}
                          className="btn-chip mono"
                          style={{ textDecoration: 'none', fontSize: 11 }}
                          title={`${h.name} (${Number(h.holding_percent || 0).toFixed(2)}%)`}
                        >
                          {h.symbol} {Number(h.holding_percent || 0).toFixed(1)}%
                        </Link>
                      ))
                    ) : (
                      <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                        {inv.description || 'Holdings breakdown syncing from quarterly SHP filings.'}
                      </span>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
