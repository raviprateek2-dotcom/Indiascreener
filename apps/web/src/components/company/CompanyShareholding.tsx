'use client';

import React, { useMemo, useState } from 'react';
import { Card } from '@/components/Primitives';
import { buildCsv } from '@/lib/format';

interface SeriesDef {
  key: string;
  label: string;
  color: string;
}

const SERIES: SeriesDef[] = [
  { key: 'promoter_holding', label: 'Promoter', color: 'var(--chart-1)' },
  { key: 'fii_holding', label: 'FIIs', color: 'var(--chart-3)' },
  { key: 'dii_holding', label: 'DIIs', color: 'var(--chart-2)' },
  { key: 'government_holding', label: 'Govt', color: 'var(--chart-4)' },
  { key: 'public_holding', label: 'Public', color: 'var(--chart-5)' },
];

export function CompanyShareholding({
  symbol,
  shareholding,
}: {
  symbol: string;
  shareholding: Array<Record<string, any>>;
}) {
  const [view, setView] = useState<'graph' | 'table'>('graph');

  const asc = useMemo(
    () =>
      [...(shareholding || [])].sort((a, b) =>
        String(a.quarter_end || '').localeCompare(String(b.quarter_end || '')),
      ),
    [shareholding],
  );

  const latest = asc[asc.length - 1] || null;
  const prev = asc[asc.length - 2] || null;
  const latestHasInstSplit =
    latest != null && (Number(latest.fii_holding || 0) > 0 || Number(latest.dii_holding || 0) > 0);
  const prevHasInstSplit =
    prev != null && (Number(prev.fii_holding || 0) > 0 || Number(prev.dii_holding || 0) > 0);

  const handleExport = () => {
    const csv = buildCsv(
      ['Quarter', 'Promoter %', 'FII %', 'DII %', 'Govt %', 'Public (Non-Inst or Total if Split N/A) %', 'Institutional Split Available', 'Pledged %'],
      asc.map((r) => {
        const hasSplit = Number(r.fii_holding || 0) > 0 || Number(r.dii_holding || 0) > 0;
        return [
          String(r.quarter_end || '').slice(0, 10),
          r.promoter_holding ?? '',
          r.fii_holding ?? '',
          r.dii_holding ?? '',
          r.government_holding ?? '',
          r.public_holding ?? '',
          hasSplit ? 'Yes' : 'No',
          r.promoter_pledged ?? '',
        ];
      }),
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${symbol}-shareholding.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (asc.length === 0) {
    return (
      <Card id="shareholding">
        <h2 className="serif-title" style={{ margin: 0, fontSize: 22 }}>Shareholding Pattern</h2>
        <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 8, marginBottom: 0 }}>
          No NSE shareholding filings indexed for {symbol}.
        </p>
      </Card>
    );
  }

  const w = 720;
  const h = 210;
  const padX = 36;
  const padY = 18;
  const xFor = (i: number) =>
    asc.length === 1 ? w / 2 : padX + (i / (asc.length - 1)) * (w - padX * 2);
  const yFor = (val: number) => padY + ((100 - Math.max(0, Math.min(100, val))) / 100) * (h - padY * 2);

  return (
    <Card id="shareholding">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
        <div>
          <h2 className="serif-title" style={{ margin: 0, fontSize: 22 }}>
            Shareholding Pattern
          </h2>
          <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
            As of {String(latest?.quarter_end || '').slice(0, 10)} · NSE SHP (Line chart used per accessibility &amp; design system)
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <button
            type="button"
            className={`btn-chip ${view === 'graph' ? 'active' : ''}`}
            onClick={() => setView('graph')}
          >
            Graph
          </button>
          <button
            type="button"
            className={`btn-chip ${view === 'table' ? 'active' : ''}`}
            onClick={() => setView('table')}
          >
            Table
          </button>
          <button type="button" className="btn-chip" onClick={handleExport}>
            Export
          </button>
        </div>
      </div>

      {/* Institutional flow plain-English takeaway */}
      {latestHasInstSplit && prevHasInstSplit && latest && prev && (
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: '0 0 12px', background: 'var(--surface)', padding: '8px 12px', borderRadius: 6, border: '1px solid var(--border)' }}>
          {(() => {
            const instDelta =
              (Number(latest.fii_holding || 0) + Number(latest.dii_holding || 0)) -
              (Number(prev.fii_holding || 0) + Number(prev.dii_holding || 0));
            const verb = instDelta > 0.01 ? 'increased' : instDelta < -0.01 ? 'trimmed' : 'held steady';
            const signed = instDelta >= 0 ? `+${instDelta.toFixed(2)}` : instDelta.toFixed(2);
            return `Institutional investors (FII + DII) ${verb} combined stake by ${signed} pp in ${String(latest.quarter_end || '').slice(0, 7)}.`;
          })()}
        </p>
      )}

      {/* Pictographic 100% stacked horizontal ownership bar for latest quarter */}
      {latest && (
        <div style={{ marginBottom: 14 }} aria-label="Latest quarter ownership split bar">
          <div style={{ display: 'flex', height: 12, borderRadius: 6, overflow: 'hidden', background: 'var(--surface)', border: '1px solid var(--border)' }}>
            {SERIES.map((s) => {
              const v = Number(latest[s.key] || 0);
              if (v <= 0) return null;
              return (
                <div
                  key={s.key}
                  style={{ width: `${Math.min(100, v)}%`, background: s.color }}
                  title={`${s.label}: ${v.toFixed(2)}%`}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* pp change pills */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        {SERIES.map((s) => {
          const isSplitCol = s.key === 'fii_holding' || s.key === 'dii_holding' || s.key === 'government_holding';
          const isPublicCol = s.key === 'public_holding';
          const cur = latest && latest[s.key] != null ? Number(latest[s.key]) : null;
          const prv = prev && prev[s.key] != null ? Number(prev[s.key]) : null;
          if (cur === null) return null;

          if (isSplitCol && !latestHasInstSplit) {
            return (
              <div key={s.key} className="shp-pill" title="NSE master SHP reports combined Non-Promoter Public holding for this quarter">
                <span className="shp-dot" style={{ background: s.color }} />
                <span style={{ fontWeight: 600 }}>{s.label}:</span>
                <span style={{ color: 'var(--muted)' }}>Not split</span>
              </div>
            );
          }

          const canCompareDelta =
            prv !== null && !(isPublicCol && !latestHasInstSplit && prevHasInstSplit);
          const delta = canCompareDelta ? cur - prv : null;
          const labelText = isPublicCol && !latestHasInstSplit ? 'Public (incl. FII/DII)' : s.label;

          return (
            <div key={s.key} className="shp-pill">
              <span className="shp-dot" style={{ background: s.color }} />
              <span style={{ fontWeight: 600 }}>{labelText}:</span>
              <span className="mono num">{cur.toFixed(2)}%</span>
              {delta !== null && (
                <span
                  className="mono num"
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: delta > 0 ? 'var(--positive)' : delta < 0 ? 'var(--negative)' : 'var(--muted)',
                  }}
                >
                  {delta >= 0 ? `+${delta.toFixed(2)}` : delta.toFixed(2)} pp
                </span>
              )}
            </div>
          );
        })}
      </div>

      {view === 'graph' ? (
        <div>
          <svg
            viewBox={`0 0 ${w} ${h}`}
            style={{ width: '100%', height: 220, display: 'block' }}
            role="img"
            aria-label={`Quarterly shareholding trend for ${symbol}`}
          >
            {[0, 25, 50, 75, 100].map((tick) => {
              const y = yFor(tick);
              return (
                <g key={tick}>
                  <line x1={padX} y1={y} x2={w - padX} y2={y} stroke="var(--border)" strokeDasharray="3 3" />
                  <text x={4} y={y + 4} fontSize="10" fill="var(--muted)">{tick}%</text>
                </g>
              );
            })}
            {SERIES.map((s) => {
              const isSplitCol = s.key === 'fii_holding' || s.key === 'dii_holding' || s.key === 'government_holding';
              const coords: Array<{ x: number; y: number; val: number; q: string }> = [];
              asc.forEach((r, idx) => {
                if (r[s.key] == null) return;
                const rowHasSplit = Number(r.fii_holding || 0) > 0 || Number(r.dii_holding || 0) > 0;
                if (isSplitCol && !rowHasSplit) return;
                const val = Number(r[s.key]);
                coords.push({ x: xFor(idx), y: yFor(val), val, q: String(r.quarter_end || '').slice(0, 7) });
              });
              if (coords.length < 2) return null;
              return (
                <g key={s.key}>
                  <polyline
                    fill="none"
                    stroke={s.color}
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    points={coords.map((c) => `${c.x},${c.y}`).join(' ')}
                  />
                  {coords.map((c, ci) => (
                    <circle key={ci} cx={c.x} cy={c.y} r="3.5" fill={s.color} stroke="var(--bg)" strokeWidth="1.2">
                      <title>{`${s.label} (${c.q}): ${c.val.toFixed(2)}%`}</title>
                    </circle>
                  ))}
                </g>
              );
            })}
          </svg>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--muted)', marginTop: 4 }}>
            <span>{String(asc[0]?.quarter_end || '').slice(0, 10)}</span>
            {asc.length > 1 && <span>{String(latest?.quarter_end || '').slice(0, 10)}</span>}
          </div>
          {!latestHasInstSplit && (
            <p style={{ fontSize: 11, color: 'var(--muted)', marginTop: 8, marginBottom: 0 }}>
              Note: NSE master SHP for {String(latest?.quarter_end || '').slice(0, 10)} reports combined Non-Promoter Public holding without a separate FII/DII breakdown.
            </p>
          )}
        </div>
      ) : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Shareholding pattern table">
          <table className="data-table">
            <thead>
              <tr>
                <th>Category</th>
                {asc.slice(-8).map((r) => (
                  <th key={String(r.quarter_end)} className="num">
                    {String(r.quarter_end || '').slice(0, 7)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SERIES.map((s) => {
                const isSplitCol = s.key === 'fii_holding' || s.key === 'dii_holding' || s.key === 'government_holding';
                return (
                  <tr key={s.key}>
                    <td>{s.label} %</td>
                    {asc.slice(-8).map((r) => {
                      const rowHasSplit = Number(r.fii_holding || 0) > 0 || Number(r.dii_holding || 0) > 0;
                      const display =
                        isSplitCol && !rowHasSplit
                          ? 'Not split'
                          : r[s.key] != null
                            ? `${Number(r[s.key]).toFixed(2)}%`
                            : '—';
                      return (
                        <td key={`${s.key}-${r.quarter_end}`} className="num mono">
                          {display}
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
    </Card>
  );
}
