'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Banner, DataTable, ErrorState, FreshnessBadge, Skeleton } from '@/components/Primitives';

export default function StatusPage() {
  const q = useQuery({ queryKey: ['global-status'], queryFn: api.getStatus, refetchInterval: 60_000 });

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
    schedule: '16:15 IST Mon–Fri',
  }));

  const isStale = q.data.overall_status !== 'FRESH';

  return (
    <div className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <h1 className="serif-title" style={{ fontSize: 32, margin: 0 }}>Pipeline &amp; Dataset Freshness</h1>
        <FreshnessBadge status={q.data.overall_status} asOf={q.data.generated_at.slice(0, 10)} />
      </div>
      {isStale && (
        <div style={{ marginBottom: 16 }}>
          <Banner tone="warn">
            <span>
              <strong>Dataset lag detected:</strong> One or more datasets exceeded their freshness threshold. Scheduled EOD sync runs at 16:15 IST (Mon–Fri).
            </span>
          </Banner>
        </div>
      )}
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
