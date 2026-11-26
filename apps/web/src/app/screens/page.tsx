'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAppSettings } from '@/components/Providers';
import { formatNumber } from '@/lib/format';
import { Card, DataTable, EmptyState, ErrorState, Skeleton, Tag } from '@/components/Primitives';

const DEFAULT_FORMULA = 'Market Capitalization > 5000 AND Return on capital employed > 15';

function ScreensInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const { grouping } = useAppSettings();
  const urlFormula = sp.get('formula') || DEFAULT_FORMULA;
  const [draft, setDraft] = useState(urlFormula);

  const savedQ = useQuery({ queryKey: ['saved-screens'], queryFn: api.getSavedScreens });
  const runQ = useQuery({
    queryKey: ['screen-run', urlFormula],
    queryFn: () => api.runScreenQuery(urlFormula),
  });

  const handleRun = (e: React.FormEvent) => {
    e.preventDefault();
    const f = draft.trim();
    if (!f) return;
    router.push(`/screens?formula=${encodeURIComponent(f)}`);
  };

  return (
    <div className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
      <h1 className="serif-title" style={{ fontSize: 32, margin: '0 0 8px' }}>Formula Stock Screener</h1>
      <p style={{ color: 'var(--muted)', margin: '0 0 20px' }}>
        URL-first AST screener. Share any query directly via its URL.
      </p>

      <Card className="section-gap">
        <form onSubmit={handleRun} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label htmlFor="formulaInput" style={{ fontWeight: 600 }}>Screening Formula</label>
          <textarea
            id="formulaInput"
            rows={3}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            style={{
              width: '100%',
              padding: 12,
              fontFamily: 'var(--font-mono)',
              fontSize: 13,
              borderRadius: 6,
              border: '1px solid var(--border-strong)',
              background: 'var(--bg)',
              color: 'var(--text)',
            }}
          />
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="submit" className="btn btn-primary">Run Query</button>
            <button type="button" className="btn" onClick={() => { setDraft(DEFAULT_FORMULA); router.push(`/screens?formula=${encodeURIComponent(DEFAULT_FORMULA)}`); }}>
              Reset Default
            </button>
          </div>
        </form>
      </Card>

      {savedQ.data && savedQ.data.length > 0 && (
        <section className="section-gap">
          <h2 className="serif-title" style={{ fontSize: 20, marginBottom: 12 }}>Saved Screens</h2>
          <div className="grid-auto">
            {savedQ.data.slice(0, 6).map((s) => (
              <Link
                key={s.id}
                href={`/screens/${s.id}`}
                className="card card-surface"
                style={{ textDecoration: 'none', color: 'inherit' }}
              >
                <Tag>Saved Screen</Tag>
                <h3 style={{ margin: '8px 0 4px', fontSize: 15 }}>{s.name}</h3>
                <p style={{ margin: 0, fontSize: 12, color: 'var(--muted)' }}>{s.description || s.formula}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="section-gap">
        <h2 className="serif-title" style={{ fontSize: 20, marginBottom: 12 }}>
          Results {runQ.data ? `(${runQ.data.results.length})` : ''}
        </h2>
        {runQ.isLoading ? (
          <Skeleton height={240} />
        ) : runQ.isError ? (
          <ErrorState title="Query Error" message={runQ.error.message} onRetry={() => runQ.refetch()} />
        ) : !runQ.data || runQ.data.results.length === 0 ? (
          <EmptyState title="No equities matched" message="Adjust your formula thresholds and re-run the query." />
        ) : (
          <DataTable
            data={runQ.data.results}
            columns={[
              {
                header: 'Symbol',
                accessorKey: 'symbol',
                cell: (i) => <Link href={`/company/${String(i.getValue())}`} className="mono" style={{ fontWeight: 700 }}>{String(i.getValue())}</Link>,
              },
              { header: 'Company', accessorKey: 'name' },
              { header: 'Price ₹', accessorKey: 'current_price', cell: (i) => <span className="mono">{formatNumber(i.getValue() as number, grouping)}</span> },
              { header: 'Mkt Cap Cr', accessorKey: 'market_cap', cell: (i) => <span className="mono">{formatNumber(i.getValue() as number, grouping)}</span> },
              { header: 'P/E', accessorKey: 'pe_ratio', cell: (i) => <span className="mono">{String(i.getValue() ?? '—')}</span> },
              { header: 'ROCE %', accessorKey: 'roce', cell: (i) => <span className="mono">{String(i.getValue() ?? '—')}</span> },
            ]}
          />
        )}
      </section>
    </div>
  );
}

export default function ScreensPage() {
  return (
    <Suspense fallback={<div className="container" style={{ paddingTop: 32 }}><Skeleton height={300} /></div>}>
      <ScreensInner />
    </Suspense>
  );
}
