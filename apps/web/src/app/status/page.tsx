'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Banner, Card, DataTable, ErrorState, FreshnessBadge, PageHeroBand, Skeleton } from '@/components/Primitives';

const CATEGORIES = ['All', 'Equities & Fundamentals', 'Market Context', 'Derivatives & Funds', 'Derived & Alerts'] as const;

export default function StatusPage() {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const q = useQuery({ queryKey: ['global-status'], queryFn: api.getStatus, refetchInterval: 60_000 });
  const inv = useQuery({ queryKey: ['global-status-inventory'], queryFn: api.getStatusInventory, refetchInterval: 60_000 });

  if (q.isLoading) return <div className="container" style={{ paddingTop: 32 }}><Skeleton height={220} /></div>;
  if (q.isError || !q.data) {
    return <div className="container" style={{ paddingTop: 32 }}><ErrorState message={q.error?.message || 'Status unavailable'} onRetry={() => q.refetch()} /></div>;
  }

  const rows = Object.entries(q.data.datasets).map(([key, d]) => ({
    dataset: key,
    source: d.source,
    as_of: d.as_of,
    row_count: d.row_count,
    status: d.status,
    schedule: '18:30 IST Mon–Fri',
  }));

  const isStale = q.data.overall_status !== 'FRESH';
  const inventoryTables = (inv.data?.tables || []).filter((t) => category === 'All' || t.category === category);
  const totalRows = (inv.data?.tables || []).reduce((sum, t) => sum + t.rowCount, 0);

  return (
    <div className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
      <PageHeroBand
        title="Data, Automation & Freshness Dashboard"
        subtitle="Live storage counts, source provenance, and IST cron schedules across equities, filings, market context, mutual funds, and derivatives."
        pills={[`Status: ${q.data.overall_status}`, `Tables: ${inv.data?.tables.length ?? 28}`, `Daily Sync: 18:30 IST`]}
        motif="pulse"
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12, marginBottom: 18 }}>
        <Card>
          <div className="muted" style={{ fontSize: 12 }}>Tracked Tables</div>
          <div className="mono" style={{ fontSize: 22, fontWeight: 700 }}>{inv.data?.tables.length ?? '—'}</div>
        </Card>
        <Card>
          <div className="muted" style={{ fontSize: 12 }}>Total Stored Rows</div>
          <div className="mono" style={{ fontSize: 22, fontWeight: 700 }}>{inv.data ? totalRows.toLocaleString('en-IN') : '—'}</div>
        </Card>
        <Card>
          <div className="muted" style={{ fontSize: 12 }}>Automated Crons</div>
          <div className="mono" style={{ fontSize: 22, fontWeight: 700 }}>{inv.data?.schedules.length ?? 4}</div>
        </Card>
        <Card>
          <div className="muted" style={{ fontSize: 12 }}>Pipeline Freshness</div>
          <div style={{ marginTop: 6 }}><FreshnessBadge status={q.data.overall_status} asOf={q.data.generated_at.slice(0, 10)} /></div>
        </Card>
      </div>

      {isStale && (
        <div style={{ marginBottom: 16 }}>
          <Banner tone="warn">
            <span>
              <strong>Dataset lag detected:</strong> One or more freshness audit keys are delayed or partial. Scheduled EOD sync runs at 18:30 IST (Mon–Fri).
            </span>
          </Banner>
        </div>
      )}

      {inv.data && (
        <div style={{ marginBottom: 28 }}>
          <h2 style={{ fontSize: 18, marginBottom: 10 }}>Automated Cron Schedules (IST)</h2>
          <DataTable
            data={inv.data.schedules}
            columns={[
              { header: 'Job', accessorKey: 'name', cell: (i) => <span className="mono">{String(i.getValue())}</span> },
              { header: 'Schedule (IST)', accessorKey: 'timeIst' },
              { header: 'Cron', accessorKey: 'cron', cell: (i) => <span className="mono">{String(i.getValue())}</span> },
              { header: 'Function', accessorKey: 'fn', cell: (i) => <span className="mono">{String(i.getValue())}</span> },
              { header: 'Scope', accessorKey: 'scope' },
            ]}
          />
        </div>
      )}

      <div style={{ marginBottom: 28 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
          <h2 style={{ fontSize: 18, margin: 0 }}>Platform Data Inventory</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                className={`btn btn-sm ${category === c ? 'btn-primary' : ''}`}
                onClick={() => setCategory(c)}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
        {inv.isLoading ? (
          <Skeleton height={240} />
        ) : (
          <DataTable
            data={inventoryTables}
            columns={[
              { header: 'Dataset', accessorKey: 'label' },
              { header: 'Table', accessorKey: 'storage', cell: (i) => <span className="mono">{String(i.getValue())}</span> },
              { header: 'Source', accessorKey: 'source' },
              { header: 'Rows', accessorKey: 'rowCount', cell: (i) => <span className="mono">{Number(i.getValue()).toLocaleString('en-IN')}</span> },
              { header: 'Last Date', accessorKey: 'lastUpdated', cell: (i) => <span className="mono">{String(i.getValue() || '—')}</span> },
              { header: 'Schedule', accessorKey: 'schedule' },
              { header: 'Automation', accessorKey: 'automation', cell: (i) => <span className="tag">{String(i.getValue())}</span> },
            ]}
          />
        )}
      </div>

      <h2 style={{ fontSize: 18, marginBottom: 10 }}>Freshness & Coverage Audit</h2>
      <DataTable
        data={rows}
        columns={[
          { header: 'Dataset', accessorKey: 'dataset' },
          { header: 'Source', accessorKey: 'source' },
          { header: 'As Of', accessorKey: 'as_of', cell: (i) => <span className="mono">{String(i.getValue())}</span> },
          { header: 'Rows', accessorKey: 'row_count', cell: (i) => <span className="mono">{String(i.getValue())}</span> },
          { header: 'Schedule', accessorKey: 'schedule' },
          { header: 'Status', accessorKey: 'status', cell: (i) => <span className="tag">{String(i.getValue())}</span> },
        ]}
      />
    </div>
  );
}
