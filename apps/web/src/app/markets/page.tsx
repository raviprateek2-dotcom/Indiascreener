'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAppSettings } from '@/components/Providers';
import { formatNumber } from '@/lib/format';
import { Card, DataTable, ErrorState, Skeleton, Tag } from '@/components/Primitives';

function normalizeClientName(name: string): string {
  return name.replace(/\s+\.\s*/g, '. ').replace(/\s+/g, ' ').trim();
}

export default function MarketsPage() {
  const { grouping } = useAppSettings();
  const [query, setQuery] = useState('');
  const [dealSide, setDealSide] = useState<'ALL' | 'BUY' | 'SELL'>('ALL');
  const [sectionView, setSectionView] = useState<'all' | 'filings' | 'deals'>('all');

  const feedQ = useQuery({ queryKey: ['markets-feed'], queryFn: () => api.getFeed(20) });
  const dealsQ = useQuery({ queryKey: ['markets-deals'], queryFn: api.getBulkDeals });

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
    <div className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
      <h1 className="serif-title" style={{ fontSize: 32, margin: '0 0 8px' }}>Markets: Disclosures &amp; Bulk Deals</h1>
      <p style={{ color: 'var(--muted)', margin: '0 0 18px' }}>Dated end-of-day filings and exchange bulk/block deals.</p>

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
          <div style={{ display: 'flex', gap: 6 }}>
            {(['all', 'filings', 'deals'] as const).map((s) => (
              <button key={s} type="button" className={`btn-chip ${sectionView === s ? 'active' : ''}`} onClick={() => setSectionView(s)}>
                {s === 'all' ? 'All Sections' : s === 'filings' ? 'Filings' : 'Bulk Deals'}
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
                { header: 'Qty', accessorKey: 'quantity', cell: (i) => <span className="mono">{formatNumber(i.getValue() as number, grouping)}</span> },
                { header: 'Value Cr', accessorKey: 'value_cr', cell: (i) => <span className="mono">{formatNumber(i.getValue() as number, grouping)}</span> },
              ]}
            />
          )}
        </section>
      )}
    </div>
  );
}
