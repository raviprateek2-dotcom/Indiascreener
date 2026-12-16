'use client';

import React, { useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAppSettings } from '@/components/Providers';
import { formatNumber, formatSignedDelta } from '@/lib/format';
import { Card, DataTable, ErrorState, Skeleton, Tag } from '@/components/Primitives';
import { getSectorVisualTheme } from '@/lib/visualThemes';
import { MarketDerivatives, MarketFlows, MarketIndices, MarketPrimary } from '@/components/MarketResearchViews';
import { MarketBacktest } from '@/components/MarketBacktest';
import { MARKET_VIEWS, marketViewFromHash, type MarketView } from '@/lib/marketViews';
import styles from '@/components/Markets.module.css';

function subscribeToMarketView(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

function getMarketView() {
  return marketViewFromHash(window.location.hash);
}

function normalizeClientName(name: string): string {
  return name.replace(/\s+\.\s*/g, '. ').replace(/\s+/g, ' ').trim();
}

type IndexQuote = {
  symbol: string;
  name: string;
  value: number;
  change?: number;
  percentChange?: number;
  change_points?: number;
  change_percent?: number;
};

export default function MarketsPage() {
  const { grouping } = useAppSettings();
  const [query, setQuery] = useState('');
  const [dealSide, setDealSide] = useState<'ALL' | 'BUY' | 'SELL'>('ALL');
  const [sectionView, setSectionView] = useState<'all' | 'filings' | 'deals' | 'investors'>('all');
  const view = useSyncExternalStore<MarketView>(subscribeToMarketView, getMarketView, () => 'overview');
  const overview = view === 'overview';
  const disclosures = view === 'disclosures';

  const feedQ = useQuery({ queryKey: ['markets-feed'], queryFn: () => api.getFeed(20), enabled: disclosures && sectionView !== 'deals' && sectionView !== 'investors' });
  const dealsQ = useQuery({ queryKey: ['markets-deals'], queryFn: api.getBulkDeals, enabled: disclosures && sectionView !== 'filings' && sectionView !== 'investors' });
  const investorsQ = useQuery({
    queryKey: ['super-investors'],
    enabled: disclosures && (sectionView === 'all' || sectionView === 'investors'),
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
    enabled: overview,
    queryFn: async () => {
      const r = await fetch('/api/v1/companies/market/indices');
      if (!r.ok) throw new Error('The market data request returned HTTP ' + r.status + '.');
      const j = (await r.json()) as
        | IndexQuote[]
        | { indices?: IndexQuote[]; allIndices?: IndexQuote[] };
      return Array.isArray(j) ? j : (j.indices || j.allIndices || []);
    },
    refetchInterval: 30_000,
  });

  const sectorsQ = useQuery({
    queryKey: ['markets-sectors'],
    enabled: overview,
    queryFn: async () => {
      const r = await fetch('/api/v1/companies/sectors/all');
      if (!r.ok) throw new Error('The market data request returned HTTP ' + r.status + '.');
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
    <div className={styles.dashboard}>
      <header className={styles.heading}>
        <h1>Markets</h1>
        <p>Track Indian market indices, institutional flows, listings, and exchange activity.</p>
      </header>
      <nav className={styles.navigation} aria-label="Markets sections">
        {MARKET_VIEWS.map(({ id, label }) => (
          <a key={id} href={'#' + id} aria-current={view === id ? 'page' : undefined}>{label}</a>
        ))}
      </nav>
      <span className="sr-only" aria-live="polite">{MARKET_VIEWS.find(item => item.id === view)?.label} view</span>
      <div className={styles.content} role="region" aria-label={MARKET_VIEWS.find(item => item.id === view)?.label}>
      {view === 'flows' && <MarketFlows />}
      {view === 'indices' && <MarketIndices />}
      {view === 'ipos-funds' && <MarketPrimary />}
      {view === 'derivatives' && <MarketDerivatives />}
      {view === 'backtest' && <MarketBacktest />}
      {overview && <>
          {indicesQ.isLoading && <Skeleton height={110} />}
          {indicesQ.isError && <ErrorState title="Could not load market indices" message={indicesQ.error.message} onRetry={() => void indicesQ.refetch()} />}
          {indicesQ.data?.length === 0 && <p>No market index snapshots are available.</p>}
          {indicesQ.data && indicesQ.data.length > 0 && (
            <section className="section-gap" style={{ minWidth: 0, maxWidth: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                <h2 className="serif-title" style={{ fontSize: 20, margin: 0 }}>Market Indices</h2>
                <span className="mono" style={{ fontSize: 11, color: 'var(--positive)', fontWeight: 700 }}>● Auto-refresh 30s</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(190px, 100%), 1fr))', gap: 10, minWidth: 0 }}>
                {indicesQ.data.slice(0, 6).map((idx) => {
                  const change = formatSignedDelta(idx.percentChange ?? idx.change_percent);
                  const points = formatNumber(idx.change ?? idx.change_points, grouping);
                  return (
                    <Card key={idx.symbol} surface>
                      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--muted)' }}>{idx.name || idx.symbol}</div>
                      <div className="mono num" style={{ fontSize: 18, fontWeight: 800, marginTop: 4 }}>
                        {formatNumber(idx.value, grouping, 2)}
                      </div>
                      <div className="mono num" style={{ fontSize: 12, fontWeight: 700, marginTop: 2, color: change.tone === 'pos' ? 'var(--positive)' : change.tone === 'neg' ? 'var(--negative)' : 'var(--muted)' }}>
                        {change.text} · {points === '—' ? 'Change in points unavailable' : points + ' pts'}
                      </div>
                    </Card>
                  );
                })}
              </div>
            </section>
          )}

          {sectorsQ.isLoading && <Skeleton height={150} />}
          {sectorsQ.isError && <ErrorState title="Could not load sectors" message={sectorsQ.error.message} onRetry={() => void sectorsQ.refetch()} />}
          {sectorsQ.data?.length === 0 && <p>No sector observations are available.</p>}
          {sectorsQ.data && sectorsQ.data.length > 0 && (
            <section className="section-gap" style={{ minWidth: 0, maxWidth: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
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

      </>}
      {disclosures && <>
          <Card className="section-gap">
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              {sectionView !== 'investors' && <input
                type="search"
                aria-label="Filter filings and bulk deals"
                placeholder="Filter by symbol, client or title..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className={styles.filter}
              />}
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {(['all', 'filings', 'deals', 'investors'] as const).map((s) => (
                  <button key={s} type="button" aria-pressed={sectionView === s} className={`btn-chip ${sectionView === s ? 'active' : ''}`} onClick={() => setSectionView(s)}>
                    {s === 'all' ? 'All Sections' : s === 'filings' ? 'Filings' : s === 'deals' ? 'Bulk Deals' : 'Super-Investors'}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {(sectionView === 'all' || sectionView === 'deals') && (['ALL', 'BUY', 'SELL'] as const).map((side) => (
                  <button key={side} type="button" aria-pressed={dealSide === side} className={`btn-chip ${dealSide === side ? 'active' : ''}`} onClick={() => setDealSide(side)}>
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
              {feedQ.isLoading ? <Skeleton height={160} /> : feedQ.isError ? <ErrorState message={feedQ.error.message} onRetry={() => void feedQ.refetch()} /> : (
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
              {dealsQ.isLoading ? <Skeleton height={160} /> : dealsQ.isError ? <ErrorState message={dealsQ.error.message} onRetry={() => void dealsQ.refetch()} /> : (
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
                <ErrorState message={investorsQ.error.message} onRetry={() => void investorsQ.refetch()} />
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
      </>}
      </div>
    </div>
  );
}
