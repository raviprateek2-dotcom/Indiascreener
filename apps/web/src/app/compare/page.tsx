'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQueries } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAppSettings } from '@/components/Providers';
import { formatCurrencyCr, formatNumber } from '@/lib/format';
import { Card, EmptyState, PageHeroBand, Skeleton, Tag } from '@/components/Primitives';

const METRIC_ROWS: Array<{
  label: string;
  better: 'high' | 'low' | 'none';
  get: (d: any) => number | null;
  fmt: (v: number | null, grouping: 'en-IN' | 'en-US') => string;
}> = [
  { label: 'Current Price (₹)', better: 'none', get: (d) => Number(d.company?.current_price) || null, fmt: (v, g) => (v != null ? `₹ ${formatNumber(v, g)}` : '—') },
  { label: 'Market Cap (Cr)', better: 'high', get: (d) => Number(d.company?.market_cap) || null, fmt: (v, g) => formatCurrencyCr(v, g) },
  { label: 'Stock P/E', better: 'low', get: (d) => (d.ttmRatios?.pe_ratio > 0 ? Number(d.ttmRatios.pe_ratio) : null), fmt: (v) => (v != null ? v.toFixed(2) : 'N/M') },
  { label: 'Price to Book', better: 'low', get: (d) => (d.ttmRatios?.price_to_book > 0 ? Number(d.ttmRatios.price_to_book) : null), fmt: (v) => (v != null ? v.toFixed(2) : '—') },
  { label: 'Dividend Yield %', better: 'high', get: (d) => (d.ttmRatios?.dividend_yield != null ? Number(d.ttmRatios.dividend_yield) : null), fmt: (v) => (v != null ? `${v.toFixed(2)}%` : '—') },
  { label: 'ROCE %', better: 'high', get: (d) => (d.ttmRatios?.roce != null ? Number(d.ttmRatios.roce) : null), fmt: (v) => (v != null ? `${v.toFixed(1)}%` : '—') },
  { label: 'ROE %', better: 'high', get: (d) => (d.ttmRatios?.roe != null ? Number(d.ttmRatios.roe) : null), fmt: (v) => (v != null ? `${v.toFixed(1)}%` : '—') },
  { label: '5Y Sales CAGR %', better: 'high', get: (d) => (d.ttmRatios?.sales_growth_5yr != null ? Number(d.ttmRatios.sales_growth_5yr) : null), fmt: (v) => (v != null ? `${v.toFixed(1)}%` : '—') },
  { label: '5Y Profit CAGR %', better: 'high', get: (d) => (d.ttmRatios?.profit_growth_5yr != null ? Number(d.ttmRatios.profit_growth_5yr) : null), fmt: (v) => (v != null ? `${v.toFixed(1)}%` : '—') },
  { label: 'OPM %', better: 'high', get: (d) => (d.ttmRatios?.opm_percent != null ? Number(d.ttmRatios.opm_percent) : null), fmt: (v) => (v != null ? `${v.toFixed(1)}%` : '—') },
  { label: 'Debt / Equity', better: 'low', get: (d) => (d.ttmRatios?.debt_to_equity != null ? Number(d.ttmRatios.debt_to_equity) : null), fmt: (v) => (v != null ? v.toFixed(2) : '—') },
];

function CompareInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const { grouping } = useAppSettings();
  const raw = sp.get('symbols') || 'TCS,INFY,HCLTECH';
  const symbols = raw
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean)
    .slice(0, 4);
  const [draft, setDraft] = useState(symbols.join(','));

  const queries = useQueries({
    queries: symbols.map((sym) => ({
      queryKey: ['compare-company', sym],
      queryFn: () => api.getCompany(sym, 'consolidated'),
    })),
  });

  const loaded = queries.map((q, i) => ({ sym: symbols[i]!, data: q.data, isLoading: q.isLoading }));

  return (
    <div className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
      <PageHeroBand
        title="Side-by-Side Peer Compare"
        subtitle="Compare 2–4 companies as columns with best and worst values highlighted per metric."
        pills={['Up to 4 Equities', 'Best / Worst Highlights', 'Visual Metric Bars']}
        motif="grid"
      />

      <Card className="section-gap">
        <form
          style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}
          onSubmit={(e) => {
            e.preventDefault();
            const cleaned = draft
              .split(',')
              .map((s) => s.trim().toUpperCase())
              .filter(Boolean)
              .slice(0, 4)
              .join(',');
            if (cleaned) router.push(`/compare?symbols=${encodeURIComponent(cleaned)}`);
          }}
        >
          <label htmlFor="compareSymbols" style={{ fontWeight: 600 }}>Symbols (max 4):</label>
          <input
            id="compareSymbols"
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            style={{ height: 44, padding: '0 12px', border: '1px solid var(--border-strong)', borderRadius: 6, background: 'var(--bg)', color: 'var(--text)', minWidth: 340, flex: '1 1 340px' }}
          />
          <button type="submit" className="btn btn-primary">Compare</button>
        </form>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 12, alignItems: 'center' }}>
          <span style={{ fontSize: 12, color: 'var(--muted)' }}>Preset Baskets:</span>
          {[
            { label: 'IT Leaders', syms: 'TCS,INFY,HCLTECH,WIPRO' },
            { label: 'Banking Titans', syms: 'SBIN,HDFCBANK,ICICIBANK,AXISBANK' },
            { label: 'Energy & Infra', syms: 'RELIANCE,NTPC,LT,ONGC' },
            { label: 'Auto Majors', syms: 'MARUTI,M&M,BAJAJ-AUTO,EICHERMOT' },
          ].map((b) => (
            <button
              key={b.label}
              type="button"
              className="btn-chip"
              onClick={() => {
                setDraft(b.syms);
                router.push(`/compare?symbols=${encodeURIComponent(b.syms)}`);
              }}
            >
              {b.label}
            </button>
          ))}
        </div>
      </Card>

      {symbols.length === 0 ? (
        <EmptyState title="No companies selected" message="Enter 2–4 comma-separated NSE/BSE symbols above." />
      ) : queries.some((q) => q.isLoading) ? (
        <div style={{ display: 'grid', gap: 10 }}>
          <p style={{ color: 'var(--muted)', margin: 0 }}>Loading comparison for {symbols.join(', ')}...</p>
          <Skeleton height={300} />
        </div>
      ) : (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Metric</th>
                {loaded.map((item) => (
                  <th key={item.sym} scope="col">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <Link href={`/company/${item.sym}`} className="mono">{item.sym}</Link>
                      {symbols.length > 1 && (
                        <button
                          type="button"
                          className="btn-chip"
                          style={{ padding: '2px 7px', fontSize: 11 }}
                          aria-label={`Remove ${item.sym}`}
                          onClick={() => {
                            const remaining = symbols.filter((s) => s !== item.sym).join(',');
                            setDraft(remaining);
                            router.push(`/compare?symbols=${encodeURIComponent(remaining)}`);
                          }}
                        >
                          ×
                        </button>
                      )}
                    </div>
                    {item.data?.company?.sector && (
                      <div style={{ fontSize: 11, fontWeight: 400, color: 'var(--muted)' }}>{item.data.company.sector}</div>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {METRIC_ROWS.map((row) => {
                const vals = loaded.map((item) => (item.data ? row.get(item.data) : null));
                const valid = vals.filter((v): v is number => v !== null && Number.isFinite(v));
                const best = row.better !== 'none' && valid.length >= 2 ? (row.better === 'high' ? Math.max(...valid) : Math.min(...valid)) : null;
                const worst = row.better !== 'none' && valid.length >= 2 ? (row.better === 'high' ? Math.min(...valid) : Math.max(...valid)) : null;
                return (
                  <tr key={row.label}>
                    <th scope="row" style={{ textAlign: 'left', fontWeight: 600 }}>{row.label}</th>
                    {vals.map((val, idx) => {
                      const isBest = best !== null && val === best && best !== worst;
                      const isWorst = worst !== null && val === worst && best !== worst;
                      return (
                        <td key={loaded[idx]!.sym} className="mono">
                          <span className={isBest ? 'val-pos' : isWorst ? 'val-neg' : ''}>
                            {row.fmt(val, grouping)}
                          </span>
                          {isBest && <Tag tone="good">Best</Tag>}
                          {isWorst && <Tag tone="bad">Worst</Tag>}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {loaded.some((x) => x.data) && (
        <div style={{ marginTop: 20 }}>
          <Card className="section-gap">
          <h2 className="serif-title" style={{ margin: '0 0 12px', fontSize: 20 }}>Visual Metric Comparison</h2>
          <div className="grid-2">
            {[
              { title: 'ROE % (Higher is better)', unit: '%', get: (d: any) => (d.ttmRatios?.roe != null ? Number(d.ttmRatios.roe) : null) },
              { title: 'Stock P/E (Valuation multiple)', unit: 'x', get: (d: any) => (d.ttmRatios?.pe_ratio > 0 ? Number(d.ttmRatios.pe_ratio) : null) },
            ].map((chart) => {
              const pts = loaded.map((item) => ({ sym: item.sym, val: item.data ? chart.get(item.data) : null }));
              const maxV = Math.max(1, ...pts.map((p) => Math.abs(p.val ?? 0)));
              return (
                <div key={chart.title} style={{ padding: 12, border: '1px solid var(--border)', borderRadius: 8 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10 }}>{chart.title}</div>
                  <div style={{ display: 'grid', gap: 8 }}>
                    {pts.map((p) => {
                      const pct = p.val !== null ? Math.max(4, Math.round((Math.abs(p.val) / maxV) * 100)) : 0;
                      return (
                        <div key={p.sym} style={{ display: 'grid', gridTemplateColumns: '92px 1fr 64px', alignItems: 'center', gap: 8 }}>
                          <span className="mono" style={{ fontSize: 12, fontWeight: 600 }}>{p.sym}</span>
                          <div style={{ height: 10, background: 'var(--surface)', borderRadius: 5, overflow: 'hidden' }}>
                            <div style={{ width: `${pct}%`, height: '100%', background: 'var(--accent)', borderRadius: 5 }} />
                          </div>
                          <span className="mono num" style={{ fontSize: 12, textAlign: 'right' }}>
                            {p.val !== null ? `${p.val.toFixed(1)}${chart.unit}` : '—'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          </Card>
        </div>
      )}
    </div>
  );
}

export default function ComparePage() {
  return (
    <Suspense fallback={<div className="container" style={{ paddingTop: 32 }}><Skeleton height={300} /></div>}>
      <CompareInner />
    </Suspense>
  );
}
