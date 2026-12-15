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
  const [selectedIndex, setSelectedIndex] = useState<'NIFTY 50' | 'NIFTY BANK'>('NIFTY 50');
  const [asOfDate, setAsOfDate] = useState<string>('');

  const iposQ = useQuery({
    queryKey: ['markets-ipos'],
    queryFn: async () => {
      const r = await fetch('/api/v1/companies/market/ipos');
      if (!r.ok) return [];
      const j = (await r.json()) as { ipos?: Array<{ slug: string; company_name: string; symbol: string | null; status: string; open_date: string | null; close_date: string | null; listing_date: string | null; price_band_low: string | null; price_band_high: string | null; issue_size_cr: string | null; qib_sub_x: string | null; nii_sub_x: string | null; retail_sub_x: string | null; total_sub_x: string | null; source: string; as_of: string }> };
      return j.ipos || [];
    },
  });

  const mfQ = useQuery({
    queryKey: ['markets-mfs'],
    queryFn: async () => {
      const r = await fetch('/api/v1/companies/market/mutual-funds');
      if (!r.ok) return [];
      const j = (await r.json()) as { schemes?: Array<{ scheme_code: string; scheme_name: string; amc_name: string; category: string; plan_type: string; option_type: string; nav: string; nav_date: string; return_1y_pct: string | null; return_3y_pct: string | null; expense_ratio_pct: string | null; aum_cr: string | null; source: string }> };
      return j.schemes || [];
    },
  });

  const derivQ = useQuery({
    queryKey: ['markets-derivatives'],
    queryFn: async () => {
      const r = await fetch('/api/v1/companies/market/derivatives?index=NIFTY');
      if (!r.ok) return null;
      return r.json() as Promise<{
        optionChain: { indexSymbol: string; expiryDate: string | null; snapshotTime: string | null; pcrOi: number | null; contracts: Array<{ strike_price: string; option_type: string; ltp: string | null; open_interest: string | null; implied_vol_pct: string | null; delta: string | null }> };
        fnoBanList: Array<{ exchange_date: string; symbol: string; mwpl_pct: string | null; status: string; source: string }>;
        mtfEligibility: Array<{ effective_date: string; symbol: string; exchange: string; eligible: boolean; haircut_pct: string | null }>;
        slbData: Array<{ obs_date: string; venue: string; instrument: string; tenor: string; lending_fee_pct: string | null; volume_shares: string | null; units: string }>;
        commodities: Array<{ exchange: string; contract_symbol: string; expiry_date: string; ltp: string; unit: string; open_interest: string | null; obs_time: string }>;
      }>;
    },
  });

  const contextQ = useQuery({
    queryKey: ['markets-context', selectedIndex, asOfDate],
    queryFn: async () => {
      const qs = new URLSearchParams({ index: selectedIndex });
      if (asOfDate) qs.set('asOf', asOfDate);
      const r = await fetch(`/api/v1/companies/market/context?${qs.toString()}`);
      if (!r.ok) return null;
      return r.json() as Promise<{
        institutionalFlows: {
          daily: Array<{ flow_date: string; category: string; net_flow_cr: string; source: string }>;
          aggregates30d: Array<{ category: string; days: number; signed_sum_cr: string; latest_date: string; source: string }>;
        };
        sectorFpiFlows: Array<{ period_end: string; sector_name: string; net_flow_cr: string; auc_cr: string | null; unit: string; definition_note: string | null; source: string }>;
        indexValuations: { indexSymbol: string; latest: { obs_date: string; close_value: string | null; pe_ratio: string | null; pb_ratio: string | null; dividend_yield: string | null; source: string } | null };
        indiaVix: { latest: { obs_date: string; close_value: string; change_pct: string | null; cadence: string; source: string } | null };
        indexConstituents: {
          indexSymbol: string;
          asOfDate: string | null;
          isHistorical: boolean;
          archiveComplete: boolean;
          constituents: Array<{ symbol: string; name: string | null; exchange: string; market_cap: string | null; weight_pct: string | null; return_1d_pct: string | null; price_as_of: string | null; effective_from: string; effective_to: string | null; source_event: string | null }>;
        };
      }>;
    },
  });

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
      {contextQ.data && (
        <section className="section-gap" aria-label="Market and Index Context">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
            <h2 className="serif-title" style={{ fontSize: 22, margin: 0 }}>
              Institutional Flows, Index Valuations &amp; Constituent Heatmap
            </h2>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <select
                aria-label="Select index"
                value={selectedIndex}
                onChange={(e) => setSelectedIndex(e.target.value as 'NIFTY 50' | 'NIFTY BANK')}
                className="btn-chip"
              >
                <option value="NIFTY 50">NIFTY 50</option>
                <option value="NIFTY BANK">NIFTY BANK</option>
              </select>
              <select
                aria-label="Membership view date"
                value={asOfDate}
                onChange={(e) => setAsOfDate(e.target.value)}
                className="btn-chip"
              >
                <option value="">Current constituents</option>
                <option value="2025-09-30">Historical (2025-09-30)</option>
              </select>
            </div>
          </div>

          <div className="grid-2" style={{ marginBottom: 14 }}>
            <Card>
              <strong style={{ fontSize: 15 }}>FII / DII Flows (30D Signed Aggregate)</strong>
              <div style={{ display: 'grid', gap: 6, marginTop: 8, fontSize: 13 }}>
                {contextQ.data.institutionalFlows.aggregates30d.length > 0 ? (
                  contextQ.data.institutionalFlows.aggregates30d.map((a) => (
                    <div key={a.category} style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span><strong>{a.category}</strong> ({a.days}d through {a.latest_date})</span>
                      <span className="mono" style={{ color: Number(a.signed_sum_cr) >= 0 ? 'var(--pos)' : 'var(--neg)' }}>
                        ₹{formatNumber(Number(a.signed_sum_cr), grouping, 0)} Cr
                      </span>
                    </div>
                  ))
                ) : (
                  <span style={{ color: 'var(--muted)' }}>No FII/DII history loaded.</span>
                )}
              </div>
              {contextQ.data.sectorFpiFlows.length > 0 && (
                <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px solid var(--border)', fontSize: 12 }}>
                  <strong>Top Sector FPI Flows ({contextQ.data.sectorFpiFlows[0]?.period_end})</strong>
                  <div style={{ display: 'grid', gap: 4, marginTop: 6 }}>
                    {contextQ.data.sectorFpiFlows.slice(0, 4).map((sf) => (
                      <div key={sf.sector_name} style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>{sf.sector_name}</span>
                        <span className="mono">₹{formatNumber(Number(sf.net_flow_cr), grouping, 0)} Cr</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>

            <Card>
              <strong style={{ fontSize: 15 }}>{selectedIndex} Valuation &amp; India VIX</strong>
              <div style={{ display: 'grid', gap: 6, marginTop: 8, fontSize: 13 }}>
                {contextQ.data.indexValuations.latest ? (
                  <div>
                    <strong>{selectedIndex}</strong> ({contextQ.data.indexValuations.latest.obs_date}): P/E{' '}
                    <span className="mono">{contextQ.data.indexValuations.latest.pe_ratio ?? '—'}x</span> · P/B{' '}
                    <span className="mono">{contextQ.data.indexValuations.latest.pb_ratio ?? '—'}x</span> · Yield{' '}
                    <span className="mono">{contextQ.data.indexValuations.latest.dividend_yield ?? '—'}%</span>
                    <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>Source: {contextQ.data.indexValuations.latest.source}</div>
                  </div>
                ) : (
                  <span style={{ color: 'var(--muted)' }}>Index valuation history unavailable.</span>
                )}
                {contextQ.data.indiaVix.latest ? (
                  <div style={{ paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                    <strong>India VIX</strong> ({contextQ.data.indiaVix.latest.obs_date}):{' '}
                    <span className="mono">{contextQ.data.indiaVix.latest.close_value}</span>
                    {contextQ.data.indiaVix.latest.change_pct != null && (
                      <span className="mono" style={{ marginLeft: 6 }}>({contextQ.data.indiaVix.latest.change_pct}%)</span>
                    )}
                    <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                      Cadence: {contextQ.data.indiaVix.latest.cadence} · Source: {contextQ.data.indiaVix.latest.source}
                    </div>
                  </div>
                ) : (
                  <span style={{ color: 'var(--muted)' }}>India VIX history unavailable.</span>
                )}
              </div>
            </Card>
          </div>

          <Card>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
              <strong style={{ fontSize: 15 }}>
                {selectedIndex} Constituent Heatmap ({contextQ.data.indexConstituents.isHistorical ? `As of ${contextQ.data.indexConstituents.asOfDate}` : 'Current'})
              </strong>
              <Tag tone={contextQ.data.indexConstituents.archiveComplete ? 'info' : 'warn'}>
                {contextQ.data.indexConstituents.constituents.length} constituents{contextQ.data.indexConstituents.archiveComplete ? '' : ' · partial archive'}
              </Tag>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 8 }}>
              {contextQ.data.indexConstituents.constituents.map((tile) => {
                const ret = tile.return_1d_pct != null ? Number(tile.return_1d_pct) : null;
                return (
                  <Link
                    key={`${tile.symbol}-${tile.effective_from}`}
                    href={`/company/${encodeURIComponent(tile.symbol)}`}
                    style={{
                      display: 'block',
                      padding: 10,
                      borderRadius: 8,
                      border: '1px solid var(--border)',
                      textDecoration: 'none',
                      color: 'inherit',
                      background: ret == null ? 'var(--surface-2)' : ret >= 0 ? 'rgba(0, 158, 115, 0.08)' : 'rgba(213, 94, 0, 0.08)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                      <strong className="mono" style={{ fontSize: 13 }}>{tile.symbol}</strong>
                      <span className="mono" style={{ fontSize: 12, color: ret == null ? 'var(--muted)' : ret >= 0 ? 'var(--pos)' : 'var(--neg)' }}>
                        {ret != null ? `${ret >= 0 ? '+' : ''}${ret.toFixed(2)}%` : '—'}
                      </span>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 4 }}>
                      {tile.exchange} · {tile.market_cap ? `₹${formatNumber(Number(tile.market_cap), grouping, 0)} Cr` : 'MCap —'}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                      {tile.price_as_of || tile.effective_from}{tile.weight_pct ? ` · Wt ${tile.weight_pct}%` : ''}
                    </div>
                  </Link>
                );
              })}
            </div>
          </Card>
        </section>
      )}
      {(iposQ.data?.length || mfQ.data?.length) ? (
        <section className="section-gap grid-2" aria-label="IPO Tracker and Mutual Fund Research">
          {iposQ.data && iposQ.data.length > 0 && (
            <Card>
              <strong style={{ fontSize: 15 }}>IPO Tracker ({iposQ.data.length})</strong>
              <div style={{ display: 'grid', gap: 8, marginTop: 8, fontSize: 12.5 }}>
                {iposQ.data.slice(0, 6).map((ipo) => (
                  <div key={ipo.slug} style={{ borderBottom: '1px solid var(--border)', paddingBottom: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <strong>{ipo.company_name}{ipo.symbol ? ` (${ipo.symbol})` : ''}</strong>
                      <Tag tone={ipo.status === 'OPEN' ? 'pos' : ipo.status === 'LISTED' ? 'info' : 'neutral'}>{ipo.status}</Tag>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>
                      Band: ₹{ipo.price_band_low ?? '—'}–{ipo.price_band_high ?? '—'} · Issue: ₹{ipo.issue_size_cr ?? '—'} Cr · Open: {ipo.open_date ?? '—'} · Close: {ipo.close_date ?? '—'}
                    </div>
                    {ipo.total_sub_x != null && (
                      <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                        Sub: Total {ipo.total_sub_x}x (QIB {ipo.qib_sub_x ?? '—'}x · NII {ipo.nii_sub_x ?? '—'}x · Retail {ipo.retail_sub_x ?? '—'}x) · As of {ipo.as_of}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}
          {mfQ.data && mfQ.data.length > 0 && (
            <Card>
              <strong style={{ fontSize: 15 }}>Mutual Fund Research ({mfQ.data.length})</strong>
              <div style={{ display: 'grid', gap: 8, marginTop: 8, fontSize: 12.5 }}>
                {mfQ.data.slice(0, 6).map((mf) => (
                  <div key={mf.scheme_code} style={{ borderBottom: '1px solid var(--border)', paddingBottom: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                      <strong>{mf.scheme_name}</strong>
                      <Tag tone={mf.plan_type === 'Direct' ? 'pos' : 'neutral'}>{mf.plan_type} · {mf.option_type}</Tag>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>
                      {mf.category} · NAV ₹{mf.nav} ({mf.nav_date}) · 1Y: {mf.return_1y_pct ?? '—'}% · 3Y: {mf.return_3y_pct ?? '—'}% · TER: {mf.expense_ratio_pct ?? '—'}%
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </section>
      ) : null}
      {derivQ.data && (
        <section className="section-gap grid-2" aria-label="Derivatives, F&O Ban, MTF, SLB and Commodities">
          <Card>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <strong style={{ fontSize: 15 }}>
                {derivQ.data.optionChain.indexSymbol} Option Chain ({derivQ.data.optionChain.expiryDate ?? '—'})
              </strong>
              {derivQ.data.optionChain.pcrOi != null && <Tag tone="info">PCR (OI): {derivQ.data.optionChain.pcrOi}</Tag>}
            </div>
            <div style={{ display: 'grid', gap: 4, fontSize: 12 }}>
              {derivQ.data.optionChain.contracts.slice(0, 6).map((c, idx) => (
                <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border)', paddingBottom: 3 }}>
                  <span className="mono">{c.strike_price} {c.option_type}</span>
                  <span className="mono">LTP ₹{c.ltp ?? '—'} · OI {c.open_interest ?? '—'} · IV {c.implied_vol_pct ?? '—'}% · Δ {c.delta ?? '—'}</span>
                </div>
              ))}
            </div>
            {derivQ.data.fnoBanList.length > 0 && (
              <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px solid var(--border)', fontSize: 12 }}>
                <strong>F&amp;O Ban List ({derivQ.data.fnoBanList[0]?.exchange_date})</strong>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                  {derivQ.data.fnoBanList.map((b) => (
                    <Tag key={b.symbol} tone={b.status === 'BAN' ? 'warn' : 'neutral'}>{b.symbol} ({b.mwpl_pct ?? '—'}%)</Tag>
                  ))}
                </div>
              </div>
            )}
          </Card>

          <Card>
            <strong style={{ fontSize: 15 }}>Commodities, MTF &amp; SLB</strong>
            <div style={{ display: 'grid', gap: 6, marginTop: 8, fontSize: 12 }}>
              {derivQ.data.commodities.slice(0, 4).map((cm) => (
                <div key={`${cm.contract_symbol}-${cm.expiry_date}`} style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border)', paddingBottom: 3 }}>
                  <span><strong>{cm.contract_symbol}</strong> ({cm.exchange} · Exp {cm.expiry_date})</span>
                  <span className="mono">₹{cm.ltp} / {cm.unit}</span>
                </div>
              ))}
              {derivQ.data.mtfEligibility.length > 0 && (
                <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                  MTF Eligible ({derivQ.data.mtfEligibility[0]?.effective_date}): {derivQ.data.mtfEligibility.filter(m => m.eligible).map(m => `${m.symbol} (${m.haircut_pct}%)`).join(', ')}
                </div>
              )}
              {derivQ.data.slbData.length > 0 && (
                <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                  SLB ({derivQ.data.slbData[0]?.obs_date}): {derivQ.data.slbData.slice(0, 3).map(s => `${s.instrument} ${s.tenor} @ ${s.lending_fee_pct}%`).join(' · ')}
                </div>
              )}
            </div>
          </Card>
        </section>
      )}
    </div>
  );
}
