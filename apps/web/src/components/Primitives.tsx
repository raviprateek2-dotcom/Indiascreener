'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table';
import { api } from '@/lib/api';
import { buildCsv, formatSignedDelta } from '@/lib/format';

export function Card({ children, surface = false, className = '' }: { children: React.ReactNode; surface?: boolean; className?: string }) {
  return <div className={`card ${surface ? 'card-surface' : ''} ${className}`}>{children}</div>;
}

export function Tag({ children }: { children: React.ReactNode }) {
  return <span className="tag">{children}</span>;
}

export function FreshnessBadge({ status, asOf }: { status: string; asOf: string }) {
  const norm = status.toUpperCase();
  const cls = norm === 'FRESH' ? 'pill-fresh' : norm === 'DELAYED' ? 'pill-delayed' : 'pill-stale';
  const icon = norm === 'FRESH' ? '●' : norm === 'DELAYED' ? '▲' : '▼';
  return (
    <Link href="/status" className={`pill ${cls}`} title="Inspect pipeline freshness">
      <span>{icon}</span>
      <span>EOD, as of {asOf}</span>
    </Link>
  );
}

export function MetricTile({
  label,
  value,
  delta,
  source,
  asOf,
}: {
  label: string;
  value: string;
  delta?: number | null;
  source: string;
  asOf: string;
}) {
  const d = delta !== undefined ? formatSignedDelta(delta) : null;
  return (
    <div className="card card-surface metric-tile" style={{ padding: 14 }}>
      <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>{label}</div>
      <div className="mono" style={{ fontSize: 20, fontWeight: 700, display: 'flex', gap: 8, alignItems: 'baseline' }}>
        <span>{value}</span>
        {d && d.text !== '—' && (
          <span className={d.tone === 'pos' ? 'val-pos' : d.tone === 'neg' ? 'val-neg' : ''} style={{ fontSize: 12 }}>
            {d.text}
          </span>
        )}
      </div>
      <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 4 }}>
        Source: {source} · As of {asOf}
      </div>
    </div>
  );
}

export function Banner({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'error'; children: React.ReactNode }) {
  const cls = tone === 'warn' ? 'banner-warn' : tone === 'error' ? 'banner-error' : '';
  return <div className={`banner ${cls}`}>{children}</div>;
}

export function EmptyState({ title, message, action }: { title: string; message: string; action?: React.ReactNode }) {
  return (
    <div className="empty-state">
      <h4 style={{ margin: '0 0 6px', fontSize: 16 }}>{title}</h4>
      <p style={{ margin: '0 0 12px', color: 'var(--muted)' }}>{message}</p>
      {action}
    </div>
  );
}

export function ErrorState({ title = 'Unable to load data', message, onRetry }: { title?: string; message: string; onRetry?: () => void }) {
  return (
    <div className="error-state" role="alert">
      <h4 style={{ margin: '0 0 6px', fontSize: 16 }}>{title}</h4>
      <p style={{ margin: '0 0 12px', color: 'var(--muted)' }}>{message}</p>
      {onRetry && (
        <button type="button" className="btn" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

export function Skeleton({ height = 24 }: { height?: number }) {
  return <div className="skeleton" style={{ height }} aria-hidden="true" />;
}

export function Sparkline({ points, color = '#0072B2' }: { points: number[]; color?: string }) {
  if (points.length < 2) return <span style={{ color: 'var(--muted)' }}>—</span>;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const coords = points
    .map((v, idx) => {
      const x = Math.round((idx / (points.length - 1)) * 68) + 2;
      const y = 18 - Math.round(((v - min) / span) * 14);
      return `${x},${y}`;
    })
    .join(' ');
  return (
    <svg width="72" height="22" aria-label="Trend sparkline">
      <polyline fill="none" stroke={color} strokeWidth="2" points={coords} />
    </svg>
  );
}

export function ChartFrame({
  title,
  takeaway,
  source,
  asOf,
  csvFilename,
  headers,
  rows,
  children,
}: {
  title: string;
  takeaway: string;
  source: string;
  asOf: string;
  csvFilename: string;
  headers: string[];
  rows: Array<Array<string | number | null | undefined>>;
  children: React.ReactNode;
}) {
  const [showTable, setShowTable] = useState(false);

  const handleCsv = () => {
    const csv = buildCsv(headers, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = csvFilename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 16 }}>{title}</h3>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>{takeaway}</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 11, color: 'var(--muted)' }}>
            Source: {source} · As of {asOf}
          </span>
          <button type="button" className="btn btn-sm" onClick={() => setShowTable((v) => !v)}>
            {showTable ? 'View Chart' : 'View Data'}
          </button>
          <button type="button" className="btn btn-sm" onClick={handleCsv}>
            CSV
          </button>
        </div>
      </div>

      {showTable ? (
        <div className="table-scroll" style={{ maxHeight: 300 }}>
          <table className="data-table">
            <thead>
              <tr>
                {headers.map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 60).map((r, i) => (
                <tr key={i}>
                  {r.map((cell, ci) => (
                    <td key={ci} className="mono">
                      {cell ?? '—'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        children
      )}
    </div>
  );
}

export function DataTable<T>({ data, columns }: { data: T[]; columns: ColumnDef<T, any>[] }) {
  const table = useReactTable({ data, columns, getCoreRowModel: getCoreRowModel() });
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          {table.getHeaderGroups().map((hg) => (
            <tr key={hg.id}>
              {hg.headers.map((header) => (
                <th key={header.id}>
                  {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id}>
              {row.getVisibleCells().map((cell) => (
                <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export type RecentCompanyEntry = {
  symbol: string;
  name: string;
  current_price?: number | string | null;
};

const RECENT_COMPANIES_KEY = 'indiscreener_recent_companies';

export function getRecentCompanies(): RecentCompanyEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_COMPANIES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, 5) : [];
  } catch {
    return [];
  }
}

export function recordRecentCompany(company: RecentCompanyEntry): void {
  if (typeof window === 'undefined' || !company.symbol) return;
  try {
    const symbol = company.symbol.toUpperCase();
    const entry: RecentCompanyEntry = {
      symbol,
      name: company.name || symbol,
      current_price: company.current_price ?? null,
    };
    const next = [entry, ...getRecentCompanies().filter((c) => c.symbol !== symbol)].slice(0, 5);
    window.localStorage.setItem(RECENT_COMPANIES_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function SearchBox({ placeholder = 'Search company or ticker (Ctrl+K)...' }: { placeholder?: string }) {
  const router = useRouter();
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Array<{ symbol: string; name: string; current_price?: number | string | null }>>([]);
  const [recent, setRecent] = useState<RecentCompanyEntry[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setRecent(getRecentCompanies());
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, []);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const items = await api.searchCompanies(query.trim());
        setResults(items);
        setOpen(true);
      } catch {
        setResults([]);
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [query]);

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setOpen(false);
    if (results.length > 0) {
      router.push(`/company/${encodeURIComponent(results[0]!.symbol)}`);
    } else {
      router.push(`/companies?q=${encodeURIComponent(q)}`);
    }
  };

  const hasDropdownContent = (query.trim().length > 0 && results.length > 0) || recent.length > 0;

  return (
    <div className="search-wrap" ref={wrapRef}>
      <form className="search-row" onSubmit={submitSearch}>
        <input
          ref={inputRef}
          className="search-input"
          type="search"
          aria-label="Search company or ticker"
          placeholder={placeholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => {
            setRecent(getRecentCompanies());
            setOpen(true);
          }}
        />
        <button type="submit" className="btn btn-primary" style={{ height: 56, padding: '0 22px' }} aria-label="Search" title="Search">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
        </button>
      </form>
      {open && hasDropdownContent && (
        <div className="search-dropdown" role="listbox" aria-label="Company search suggestions">
          {query.trim().length > 0 && results.length > 0 && (
            <>
              <div style={{ padding: '6px 14px', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--muted)', background: 'var(--surface)', borderBottom: '1px solid var(--border)' }}>
                Matching Companies
              </div>
              {results.slice(0, 8).map((r) => (
                <Link
                  key={`match-${r.symbol}`}
                  href={`/company/${encodeURIComponent(r.symbol)}`}
                  className="search-item"
                  onClick={() => setOpen(false)}
                >
                  <span>
                    <strong className="mono">{r.symbol}</strong> · {r.name}
                  </span>
                  <span className="mono">₹ {r.current_price ?? '—'}</span>
                </Link>
              ))}
            </>
          )}
          {recent.length > 0 && (
            <>
              <div style={{ padding: '6px 14px', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--muted)', background: 'var(--surface)', borderBottom: '1px solid var(--border)' }}>
                Recently Opened
              </div>
              {recent.map((r) => (
                <Link
                  key={`recent-${r.symbol}`}
                  href={`/company/${encodeURIComponent(r.symbol)}`}
                  className="search-item"
                  onClick={() => setOpen(false)}
                >
                  <span>
                    <strong className="mono">{r.symbol}</strong> · {r.name}
                  </span>
                  <span className="mono">{r.current_price != null ? `₹ ${r.current_price}` : 'Recent'}</span>
                </Link>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
