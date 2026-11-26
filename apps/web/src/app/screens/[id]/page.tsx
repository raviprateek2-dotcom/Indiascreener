'use client';

import React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAppSettings } from '@/components/Providers';
import { formatNumber } from '@/lib/format';
import { DataTable, EmptyState, ErrorState, Skeleton, Tag } from '@/components/Primitives';

export default function SavedScreenDetailPage() {
  const params = useParams<{ id: string }>();
  const { grouping } = useAppSettings();
  const savedQ = useQuery({ queryKey: ['saved-screens'], queryFn: api.getSavedScreens });
  const screen = (savedQ.data || []).find((s) => String(s.id) === params.id);

  const runQ = useQuery({
    queryKey: ['screen-run', screen?.formula],
    queryFn: () => api.runScreenQuery(screen!.formula),
    enabled: Boolean(screen?.formula),
  });

  if (savedQ.isLoading) {
    return <div className="container" style={{ paddingTop: 32 }}><Skeleton height={200} /></div>;
  }

  if (!screen) {
    return (
      <div className="container" style={{ paddingTop: 32 }}>
        <EmptyState
          title="Saved screen not found"
          message="This screen ID does not exist."
          action={<Link href="/screens" className="btn">Back to Screener</Link>}
        />
      </div>
    );
  }

  return (
    <div className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
      <Tag>Saved Screen #{screen.id}</Tag>
      <h1 className="serif-title" style={{ fontSize: 32, margin: '8px 0' }}>{screen.name}</h1>
      <p className="mono" style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 20 }}>{screen.formula}</p>

      {runQ.isLoading ? (
        <Skeleton height={240} />
      ) : runQ.isError ? (
        <ErrorState message={runQ.error.message} onRetry={() => runQ.refetch()} />
      ) : !runQ.data || runQ.data.results.length === 0 ? (
        <EmptyState title="No matching equities" message="No companies currently pass this saved screen." />
      ) : (
        <DataTable
          data={runQ.data.results}
          columns={[
            { header: 'Symbol', accessorKey: 'symbol', cell: (i) => <Link href={`/company/${String(i.getValue())}`} className="mono" style={{ fontWeight: 700 }}>{String(i.getValue())}</Link> },
            { header: 'Company', accessorKey: 'name' },
            { header: 'Price ₹', accessorKey: 'current_price', cell: (i) => <span className="mono">{formatNumber(i.getValue() as number, grouping)}</span> },
            { header: 'Mkt Cap Cr', accessorKey: 'market_cap', cell: (i) => <span className="mono">{formatNumber(i.getValue() as number, grouping)}</span> },
            { header: 'P/E', accessorKey: 'pe_ratio', cell: (i) => <span className="mono">{String(i.getValue() ?? '—')}</span> },
            { header: 'ROCE %', accessorKey: 'roce', cell: (i) => <span className="mono">{String(i.getValue() ?? '—')}</span> },
          ]}
        />
      )}
    </div>
  );
}
