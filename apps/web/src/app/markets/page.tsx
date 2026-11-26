'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAppSettings } from '@/components/Providers';
import { formatNumber } from '@/lib/format';
import { Card, DataTable, ErrorState, Skeleton, Tag } from '@/components/Primitives';

export default function MarketsPage() {
  const { grouping } = useAppSettings();
  const feedQ = useQuery({ queryKey: ['markets-feed'], queryFn: () => api.getFeed(20) });
  const dealsQ = useQuery({ queryKey: ['markets-deals'], queryFn: api.getBulkDeals });

  return (
    <div className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
      <h1 className="serif-title" style={{ fontSize: 32, margin: '0 0 8px' }}>Markets: Disclosures &amp; Bulk Deals</h1>
      <p style={{ color: 'var(--muted)', margin: '0 0 24px' }}>Dated end-of-day filings and exchange bulk/block deals.</p>

      <section className="section-gap">
        <h2 className="serif-title" style={{ fontSize: 22, marginBottom: 12 }}>Exchange Filings</h2>
        {feedQ.isLoading ? <Skeleton height={160} /> : feedQ.isError ? <ErrorState message={feedQ.error.message} /> : (
          <Card>
            {(feedQ.data || []).map((f, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--border)', gap: 12 }}>
                <div>
                  <Tag>{f.category || 'FILING'} | {f.date.slice(0, 10)}</Tag>{' '}
                  <Link href={`/company/${f.symbol}`} className="mono" style={{ fontWeight: 700 }}>{f.symbol}</Link>{' '}
                  <span>{f.title}</span>
                </div>
              </div>
            ))}
          </Card>
        )}
      </section>

      <section className="section-gap">
        <h2 className="serif-title" style={{ fontSize: 22, marginBottom: 12 }}>Bulk &amp; Block Deals</h2>
        {dealsQ.isLoading ? <Skeleton height={160} /> : dealsQ.isError ? <ErrorState message={dealsQ.error.message} /> : (
          <DataTable
            data={dealsQ.data || []}
            columns={[
              { header: 'Symbol', accessorKey: 'symbol', cell: (i) => <Link href={`/company/${String(i.getValue())}`} className="mono" style={{ fontWeight: 700 }}>{String(i.getValue())}</Link> },
              { header: 'Date', accessorKey: 'deal_date', cell: (i) => <span className="mono">{String(i.getValue()).slice(0, 10)}</span> },
              { header: 'Client', accessorKey: 'client_name' },
              { header: 'Type', accessorKey: 'deal_type' },
              { header: 'Qty', accessorKey: 'quantity', cell: (i) => <span className="mono">{formatNumber(i.getValue() as number, grouping)}</span> },
              { header: 'Value Cr', accessorKey: 'value_cr', cell: (i) => <span className="mono">{formatNumber(i.getValue() as number, grouping)}</span> },
            ]}
          />
        )}
      </section>
    </div>
  );
}
