'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAppSettings } from '@/components/Providers';
import { buildCsv, formatNumber } from '@/lib/format';
import { relaxFormulaThreshold, validateFormulaSyntax } from '@/lib/screenerHelpers';
import { Card, CardMotif, DataTable, EmptyState, ErrorState, PageHeroBand, Skeleton, Tag } from '@/components/Primitives';
import { DeeperScreenPanel } from '@/components/DeeperScreenPanel';
import { getScreenVisualTheme } from '@/lib/visualThemes';

const DEFAULT_FORMULA = 'Market Capitalization > 5000 AND Return on capital employed > 15';
const FORMULA_FIELDS = [
  'Market Capitalization',
  'Return on capital employed',
  'Price to Earning',
  'Debt to Equity',
  'Return on equity',
  'Sales growth 5yr',
  'Profit growth 5yr',
  'OPM',
  'Dividend Yield',
  'Price to book value',
  'Promoter holding',
];

function ScreensInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const { grouping } = useAppSettings();
  const urlFormula = sp.get('formula') || DEFAULT_FORMULA;
  const [draft, setDraft] = useState(urlFormula);
  const [cohortFilter, setCohortFilter] = useState('');
  const [selectedSymbols, setSelectedSymbols] = useState<string[]>([]);
  const [showAllMetrics, setShowAllMetrics] = useState(false);
  const [metricQuery, setMetricQuery] = useState('');
  const syntaxWarning = validateFormulaSyntax(draft);

  const metricsCatalogQ = useQuery({
    queryKey: ['screener-metrics-catalog'],
    enabled: showAllMetrics,
    queryFn: async () => {
      const r = await fetch('/api/v1/screener/metrics');
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<Array<{ alias: string; displayName: string; description: string; unit: string; dataType: string }>>;
    },
  });

  const toggleCompareSymbol = (sym: string) => {
    setSelectedSymbols((prev) =>
      prev.includes(sym) ? prev.filter((s) => s !== sym) : prev.length < 4 ? [...prev, sym] : prev,
    );
  };

  const savedQ = useQuery({ queryKey: ['saved-screens'], queryFn: api.getSavedScreens });
  const runQ = useQuery({
    queryKey: ['screen-run', urlFormula],
    queryFn: () => api.runScreenQuery(urlFormula),
    retry: false,
  });

  const handleRun = (e: React.FormEvent) => {
    e.preventDefault();
    const f = draft.trim();
    if (!f || validateFormulaSyntax(f)) return;
    router.push(`/screens?formula=${encodeURIComponent(f)}`);
  };

  const relaxFormula = () => {
    const next = relaxFormulaThreshold(urlFormula);
    if (next === urlFormula) return;
    setDraft(next);
    router.push(`/screens?formula=${encodeURIComponent(next)}`);
  };

  const exportCsv = () => {
    if (!runQ.data?.results.length) return;
    const csv = buildCsv(
      ['Symbol', 'Company', 'Price', 'Market Cap Cr', 'P/E', 'ROCE %'],
      runQ.data.results.map((r) => [r.symbol, r.name, r.current_price, r.market_cap, r.pe_ratio, r.roce])
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'indiscreener-screen.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
      <PageHeroBand
        title="Formula Stock Screener"
        subtitle="Query 4,900+ NSE & BSE equities with URL-first AST-validated financial formulas and exact NUMERIC ratios."
        pills={['4,972 Equities', 'AST Formula Engine', 'CSV Export']}
        motif="filter"
      />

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
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: 12, color: 'var(--muted)' }}>Starter Presets:</span>
            {[
              { label: 'Blue-Chip Compounders', f: 'Market Capitalization > 25000 AND Return on capital employed > 18 AND Debt to Equity < 0.5' },
              { label: 'Zero-Debt Dividend', f: 'Debt to Equity < 0.1 AND Dividend Yield > 2 AND Return on equity > 12' },
              { label: 'GARP Quality', f: 'Price to Earning < 25 AND Return on capital employed > 15 AND Sales growth 5yr > 12' },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                className="btn-chip"
                onClick={() => {
                  setDraft(p.f);
                  router.push(`/screens?formula=${encodeURIComponent(p.f)}`);
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: 12, color: 'var(--muted)' }}>Insert field:</span>
            {FORMULA_FIELDS.map((field) => (
              <button
                key={field}
                type="button"
                className="btn btn-sm"
                onClick={() => setDraft((prev) => (prev.trim() ? `${prev.trim()} AND ${field} > 10` : `${field} > 10`))}
              >
                + {field}
              </button>
            ))}
            <button
              type="button"
              className="btn-chip"
              onClick={() => setShowAllMetrics((v) => !v)}
            >
              {showAllMetrics ? 'Hide Metric Catalog' : 'Browse All Metrics ▾'}
            </button>
          </div>
          {showAllMetrics && (
            <div style={{ padding: 10, borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface)' }}>
              <input
                type="text"
                placeholder="Filter supported formula metrics (e.g. ROCE, Debt, Sales, Pledge)..."
                value={metricQuery}
                onChange={(e) => setMetricQuery(e.target.value)}
                style={{ width: '100%', maxWidth: 360, height: 32, padding: '0 10px', marginBottom: 8, borderRadius: 6, border: '1px solid var(--border-strong)', background: 'var(--bg)', color: 'var(--text)', fontSize: 12 }}
              />
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', maxHeight: 160, overflowY: 'auto' }}>
                {Array.from(
                  new Map((metricsCatalogQ.data || []).map((m) => [m.displayName, m])).values(),
                )
                  .filter((m) => {
                    const q = metricQuery.trim().toLowerCase();
                    if (!q) return true;
                    return m.displayName.toLowerCase().includes(q) || m.alias.toLowerCase().includes(q) || m.description.toLowerCase().includes(q);
                  })
                  .map((m) => (
                    <button
                      key={m.alias}
                      type="button"
                      className="btn-chip"
                      title={`${m.description}${m.unit ? ` (${m.unit})` : ''}`}
                      onClick={() => setDraft((prev) => (prev.trim() ? `${prev.trim()} AND ${m.displayName} > 0` : `${m.displayName} > 0`))}
                    >
                      + {m.displayName}
                    </button>
                  ))}
              </div>
            </div>
          )}
          {syntaxWarning && (
            <div style={{ fontSize: 12, color: 'var(--warning)', fontWeight: 600 }}>
              Syntax hint: {syntaxWarning}
            </div>
          )}
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="submit" className="btn btn-primary" disabled={Boolean(syntaxWarning)}>Run Query</button>
            <button type="button" className="btn" onClick={() => { setDraft(DEFAULT_FORMULA); router.push(`/screens?formula=${encodeURIComponent(DEFAULT_FORMULA)}`); }}>
              Reset Default
            </button>
            {runQ.data && runQ.data.results.length > 0 && (
              <button type="button" className="btn" onClick={exportCsv}>
                Download CSV
              </button>
            )}
          </div>
        </form>
      </Card>

      {savedQ.data && savedQ.data.length > 0 && (
        <section className="section-gap">
          <h2 className="serif-title" style={{ fontSize: 20, marginBottom: 12 }}>Saved Screens</h2>
          <div className="grid-3">
            {savedQ.data.slice(0, 6).map((s) => {
              const { theme, motif } = getScreenVisualTheme(s.name);
              return (
                <Link
                  key={s.id}
                  href={`/screens/${s.id}`}
                  className={`card card-surface feature-card ${theme}`}
                  style={{ textDecoration: 'none', color: 'inherit' }}
                >
                  <CardMotif kind={motif} />
                  <div>
                    <Tag>Saved Screen</Tag>
                    <h3 style={{ margin: '10px 0 6px', fontSize: 16 }}>{s.name}</h3>
                    <p style={{ margin: 0, fontSize: 12, color: 'var(--text-secondary)' }}>{s.description || s.formula}</p>
                  </div>
                  <span className="link-accent" style={{ fontSize: 12 }}>Run screen →</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section className="section-gap">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <h2 className="serif-title" style={{ fontSize: 20, margin: 0 }}>
            Results{' '}
            {runQ.data
              ? `(${runQ.data.results.length}${runQ.data.total && runQ.data.total > runQ.data.results.length ? ` of ${runQ.data.total} matches` : ''})`
              : ''}
            {runQ.data?.excludedCount ? (
              <span style={{ fontSize: 12, fontWeight: 400, color: 'var(--muted)', marginLeft: 10 }}>
                ({runQ.data.excludedCount} inactive/limited-data companies excluded)
              </span>
            ) : null}
          </h2>
          {selectedSymbols.length >= 2 && (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <Link
                href={`/compare?symbols=${encodeURIComponent(selectedSymbols.join(','))}`}
                className="btn btn-primary btn-sm"
                style={{ textDecoration: 'none' }}
              >
                Compare Selected ({selectedSymbols.length}) →
              </Link>
              <button type="button" className="btn btn-sm" onClick={() => setSelectedSymbols([])}>
                Clear
              </button>
            </div>
          )}
        </div>
        {runQ.isLoading ? (
          <Skeleton height={240} />
        ) : runQ.isError ? (
          <ErrorState title="Query Error" message={runQ.error.message} onRetry={() => runQ.refetch()} />
        ) : !runQ.data || runQ.data.results.length === 0 ? (
          <EmptyState
            title="No equities matched"
            message="Your formula returned zero matches. Relax a numeric threshold or reset to default."
            action={
              <button type="button" className="btn btn-primary" onClick={relaxFormula}>
                Relax threshold automatically
              </button>
            }
          />
        ) : (
          <>
            <DeeperScreenPanel
              formula={urlFormula}
              results={runQ.data.results}
              totalMatches={runQ.data.total}
              onApplyFormula={(next) => {
                setDraft(next);
                router.push(`/screens?formula=${encodeURIComponent(next)}`);
              }}
              cohortFilter={cohortFilter}
              onCohortFilterChange={setCohortFilter}
            />
            <DataTable
              data={
                cohortFilter.trim()
                  ? runQ.data.results.filter(
                      (r) =>
                        r.symbol.toLowerCase().includes(cohortFilter.trim().toLowerCase()) ||
                        r.name.toLowerCase().includes(cohortFilter.trim().toLowerCase()),
                    )
                  : runQ.data.results
              }
              columns={[
              {
                header: 'Compare',
                accessorKey: 'symbol',
                cell: (i) => {
                  const sym = String(i.getValue());
                  const checked = selectedSymbols.includes(sym);
                  return (
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!checked && selectedSymbols.length >= 4}
                      aria-label={`Select ${sym} for comparison`}
                      onChange={() => toggleCompareSymbol(sym)}
                    />
                  );
                },
              },
              {
                header: 'Symbol',
                accessorKey: 'symbol',
                cell: (i) => <Link href={`/company/${String(i.getValue())}`} className="mono" style={{ fontWeight: 700 }}>{String(i.getValue())}</Link>,
              },
              { header: 'Company', accessorKey: 'name' },
              { header: 'Price ₹', accessorKey: 'current_price', cell: (i) => <div className="mono num" style={{ textAlign: 'right' }}>{formatNumber(i.getValue() as number, grouping, 2)}</div> },
              { header: 'Mkt Cap Cr', accessorKey: 'market_cap', cell: (i) => <div className="mono num" style={{ textAlign: 'right' }}>{formatNumber(i.getValue() as number, grouping, 0)}</div> },
              { header: 'P/E', accessorKey: 'pe_ratio', cell: (i) => <div className="mono num" style={{ textAlign: 'right' }}>{i.getValue() != null ? formatNumber(Number(i.getValue()), grouping, 2) : '—'}</div> },
              { header: 'ROCE %', accessorKey: 'roce', cell: (i) => <div className="mono num" style={{ textAlign: 'right' }}>{i.getValue() != null ? `${Number(i.getValue()).toFixed(1)}%` : '—'}</div> },
            ]}
          />
          </>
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
