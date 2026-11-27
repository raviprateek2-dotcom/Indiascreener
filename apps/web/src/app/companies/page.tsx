'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAppSettings } from '@/components/Providers';
import { formatNumber } from '@/lib/format';
import { DataTable, EmptyState, ErrorState, Skeleton } from '@/components/Primitives';

function CompaniesDirectoryInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const { grouping } = useAppSettings();

  const q = sp.get('q') || '';
  const sector = sp.get('sector') || 'all';
  const page = Number(sp.get('page') || '1');
  const activeOnly = sp.get('activeOnly') !== 'false';
  const sortBy = sp.get('sortBy') || 'market_cap';
  const sortOrder = sp.get('sortOrder') || 'DESC';

  const dirQ = useQuery({
    queryKey: ['directory', q, sector, page, activeOnly, sortBy, sortOrder],
    queryFn: () => {
      const p = new URLSearchParams({ page: String(page), limit: '25', sortBy, sortOrder });
      if (q) p.set('q', q);
      if (sector !== 'all') p.set('sector', sector);
      if (activeOnly) p.set('activeOnly', 'true');
      return api.getDirectory(p);
    },
  });

  const updateParam = (key: string, val: string) => {
    const next = new URLSearchParams(sp.toString());
    if (!val || val === 'all') next.delete(key);
    else next.set(key, val);
    if (key !== 'page') next.set('page', '1');
    router.push(`/companies?${next.toString()}`);
  };

  return (
    <div className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
      <h1 className="serif-title" style={{ fontSize: 32, margin: '0 0 8px' }}>Indian Equities Directory</h1>
      <p style={{ color: 'var(--muted)', margin: '0 0 20px' }}>
        URL-first directory across NSE &amp; BSE listed equities.
      </p>

      <div className="card" style={{ marginBottom: 16, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          type="search"
          aria-label="Filter companies"
          placeholder="Filter by symbol or name..."
          defaultValue={q}
          onKeyDown={(e) => {
            if (e.key === 'Enter') updateParam('q', (e.target as HTMLInputElement).value.trim());
          }}
          style={{ height: 44, padding: '0 12px', border: '1px solid var(--border-strong)', borderRadius: 6, background: 'var(--bg)', color: 'var(--text)' }}
        />
        <label style={{ display: 'inline-flex', gap: 6, alignItems: 'center', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={activeOnly}
            onChange={(e) => updateParam('activeOnly', e.target.checked ? 'true' : 'false')}
          />
          <span>Active Traded Only</span>
        </label>
        <select
          aria-label="Sort by metric"
          value={sortBy}
          onChange={(e) => updateParam('sortBy', e.target.value)}
          style={{ height: 44, padding: '0 10px', border: '1px solid var(--border-strong)', borderRadius: 6, background: 'var(--bg)', color: 'var(--text)' }}
        >
          <option value="market_cap">Sort: Market Cap</option>
          <option value="current_price">Sort: Price</option>
          <option value="pe_ratio">Sort: P/E Ratio</option>
          <option value="roce">Sort: ROCE %</option>
        </select>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => updateParam('sortOrder', sortOrder === 'DESC' ? 'ASC' : 'DESC')}
        >
          {sortOrder === 'DESC' ? '↓ High–Low' : '↑ Low–High'}
        </button>
        {dirQ.data && <span className="mono" style={{ marginLeft: 'auto', fontSize: 13 }}>{formatNumber(dirQ.data.total, grouping)} companies</span>}
      </div>

      {dirQ.isLoading ? (
        <Skeleton height={300} />
      ) : dirQ.isError ? (
        <ErrorState message={dirQ.error.message} onRetry={() => dirQ.refetch()} />
      ) : !dirQ.data || dirQ.data.companies.length === 0 ? (
        <EmptyState
          title="No matching equities found"
          message="Relax your search or sector filter to view all listed companies."
          action={<Link href="/companies" className="btn">Reset filters</Link>}
        />
      ) : (
        <>
          <DataTable
            data={dirQ.data.companies}
            columns={[
              {
                header: 'Symbol',
                accessorKey: 'symbol',
                cell: (i) => <Link href={`/company/${String(i.getValue())}`} className="mono" style={{ fontWeight: 700 }}>{String(i.getValue())}</Link>,
              },
              { header: 'Company', accessorKey: 'name' },
              { header: 'Sector', accessorKey: 'sector' },
              { header: 'Price ₹', accessorKey: 'current_price', cell: (i) => <span className="mono">{formatNumber(i.getValue() as number, grouping)}</span> },
              { header: 'Mkt Cap Cr', accessorKey: 'market_cap', cell: (i) => <span className="mono">{formatNumber(i.getValue() as number, grouping)}</span> },
              { header: 'P/E', accessorKey: 'pe_ratio', cell: (i) => <span className="mono">{String(i.getValue() ?? '—')}</span> },
              { header: 'ROCE %', accessorKey: 'roce', cell: (i) => <span className="mono">{String(i.getValue() ?? '—')}</span> },
            ]}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 16 }}>
            <button type="button" className="btn btn-sm" disabled={page <= 1} onClick={() => updateParam('page', String(page - 1))}>
              ← Previous
            </button>
            <span className="mono" style={{ fontSize: 13 }}>Page {dirQ.data.page} of {dirQ.data.totalPages}</span>
            <button type="button" className="btn btn-sm" disabled={page >= dirQ.data.totalPages} onClick={() => updateParam('page', String(page + 1))}>
              Next →
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default function CompaniesPage() {
  return (
    <Suspense fallback={<div className="container" style={{ paddingTop: 32 }}><Skeleton height={300} /></div>}>
      <CompaniesDirectoryInner />
    </Suspense>
  );
}
