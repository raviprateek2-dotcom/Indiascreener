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
import {
  HNI_COUNTER_GUIDANCE,
  QUESTION_LABELS,
  SCREENER_4Q_PROFILES,
  calculatePositionSizing,
  evaluateScreenerRowSafety,
  type AudienceModeId,
} from '@/lib/screener4q';

const DEFAULT_FORMULA = SCREENER_4Q_PROFILES[0]!.defaultFormula;
const FORMULA_FIELDS = [
  'Market Capitalization',
  'Return on capital employed',
  'Price to Earning',
  'Debt to equity',
  'Return on equity',
  'Sales growth 5yr',
  'Profit growth 5yr',
  'Operating Margin',
  'Dividend Yield',
  'Price to Book',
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
  const [audienceMode, setAudienceMode] = useState<AudienceModeId>('mature_investor');
  const [showDecisionRules, setShowDecisionRules] = useState(false);
  const [showHniNote, setShowHniNote] = useState(false);
  const [portfolioInr, setPortfolioInr] = useState(500_000);
  const [riskPct, setRiskPct] = useState(1.0);
  const [stopPct, setStopPct] = useState(10);
  const [maxCapPct, setMaxCapPct] = useState(5);
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [saveAlert, setSaveAlert] = useState(true);
  const [saveStatus, setSaveStatus] = useState<{ tone: 'ok' | 'err'; msg: string; id?: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const syntaxWarning = validateFormulaSyntax(draft);

  const handleSaveScreen = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = typeof window !== 'undefined' ? localStorage.getItem('indiscreener_token') : null;
    if (!token) {
      setSaveStatus({ tone: 'err', msg: 'Sign in first to save screens and enable 20:00 IST alerts.' });
      return;
    }
    const name = (saveName || `${activeProfile.label} Screen`).trim();
    setSaving(true);
    setSaveStatus(null);
    try {
      const r = await fetch('/api/v1/screener/saved', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          name,
          description: activeProfile.summary,
          formula: draft.trim(),
          alertsEnabled: saveAlert,
        }),
      });
      const j = (await r.json().catch(() => ({}))) as { id?: number; error?: string };
      if (!r.ok) {
        setSaveStatus({ tone: 'err', msg: j.error || `Failed to save (HTTP ${r.status})` });
      } else {
        setSaveStatus({
          tone: 'ok',
          msg: `Saved "${name}"${saveAlert ? ' with 20:00 IST daily alerts enabled' : ''}.`,
          id: j.id,
        });
        setSaveName('');
      }
    } catch {
      setSaveStatus({ tone: 'err', msg: 'Network error while saving screen.' });
    } finally {
      setSaving(false);
    }
  };

  const activeProfile = SCREENER_4Q_PROFILES.find((p) => p.id === audienceMode) ?? SCREENER_4Q_PROFILES[0]!;
  const sizingPreview = calculatePositionSizing({
    portfolioValueInr: portfolioInr,
    riskPct,
    stopLossPct: stopPct,
    maxPositionPct: maxCapPct,
    tranches: activeProfile.sizingDefaults.tranches,
  });

  const selectAudienceMode = (id: AudienceModeId) => {
    const prof = SCREENER_4Q_PROFILES.find((p) => p.id === id);
    if (!prof) return;
    setAudienceMode(id);
    setRiskPct(prof.sizingDefaults.riskPerTradePct);
    setStopPct(prof.sizingDefaults.defaultStopPct);
    setMaxCapPct(prof.sizingDefaults.maxPositionPct);
    setDraft(prof.defaultFormula);
    router.push(`/screens?formula=${encodeURIComponent(prof.defaultFormula)}`);
  };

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
        subtitle="Query 4,900+ NSE & BSE equities with audience-tuned 2–3 question lenses, AST-validated formulas, and exact NUMERIC ratios."
        pills={['4,972 Equities', '2–3 Question Lenses', 'Non-Advisory Rules']}
        motif="filter"
      />

      {/* Audience Lens Selector (2-3 of 4 Core Questions) */}
      <Card className="section-gap">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
          <div>
            <strong style={{ fontSize: 14 }}>Decision Lens (Select Your Workflow)</strong>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>{activeProfile.summary}</div>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            {activeProfile.questionsAnswered.map((q) => (
              <Tag key={q} tone="good">{QUESTION_LABELS[q]}</Tag>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 }}>
          {SCREENER_4Q_PROFILES.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`btn-chip ${audienceMode === p.id ? 'active' : ''}`}
              onClick={() => selectAudienceMode(p.id)}
            >
              {p.label}
            </button>
          ))}
          <button
            type="button"
            className="btn-chip"
            onClick={() => setShowDecisionRules((v) => !v)}
          >
            {showDecisionRules ? 'Hide Sizing & Exit Rules ▴' : 'Sizing & Exit Rules ▾'}
          </button>
          <button
            type="button"
            className="btn-chip"
            onClick={() => setShowHniNote((v) => !v)}
          >
            HNI / No Time?
          </button>
        </div>

        {showHniNote && (
          <div style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface)', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 10 }}>
            <strong>{HNI_COUNTER_GUIDANCE.segment} ({HNI_COUNTER_GUIDANCE.stance}):</strong> {HNI_COUNTER_GUIDANCE.message}
          </div>
        )}

        {showDecisionRules && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
            <div>
              <strong style={{ fontSize: 13 }}>Question Rule Mapping ({activeProfile.questionsAnswered.length}/4 Answered)</strong>
              <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 12, display: 'grid', gap: 4, color: 'var(--text-secondary)' }}>
                {activeProfile.questionRules.map((qr) => (
                  <li key={qr.question}>
                    <strong>{QUESTION_LABELS[qr.question]}:</strong> {qr.rule}
                  </li>
                ))}
              </ul>
              <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 6 }}>
                <strong>Edge-case handling:</strong> {activeProfile.edgeCaseNote}
              </div>
            </div>

            <div>
              <strong style={{ fontSize: 13 }}>3. How Much to Buy · Sizing Guardrails</strong>
              <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>{activeProfile.sizingDefaults.guidance}</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, marginTop: 8 }}>
                <label style={{ fontSize: 11 }}>
                  Portfolio (₹)
                  <input type="number" min={1000} step={10000} value={portfolioInr} onChange={(e) => setPortfolioInr(Number(e.target.value) || 0)} style={{ width: '100%', height: 30, padding: '0 8px', marginTop: 2, borderRadius: 6, border: '1px solid var(--border-strong)', background: 'var(--bg)', color: 'var(--text)' }} />
                </label>
                <label style={{ fontSize: 11 }}>
                  Max Cap (%)
                  <input type="number" min={1} max={25} step={0.5} value={maxCapPct} onChange={(e) => setMaxCapPct(Number(e.target.value) || 1)} style={{ width: '100%', height: 30, padding: '0 8px', marginTop: 2, borderRadius: 6, border: '1px solid var(--border-strong)', background: 'var(--bg)', color: 'var(--text)' }} />
                </label>
                <label style={{ fontSize: 11 }}>
                  Risk Budget (%)
                  <input type="number" min={0.1} max={5} step={0.1} value={riskPct} onChange={(e) => setRiskPct(Number(e.target.value) || 0.5)} style={{ width: '100%', height: 30, padding: '0 8px', marginTop: 2, borderRadius: 6, border: '1px solid var(--border-strong)', background: 'var(--bg)', color: 'var(--text)' }} />
                </label>
                <label style={{ fontSize: 11 }}>
                  Stop Distance (%)
                  <input type="number" min={1} max={50} step={1} value={stopPct} onChange={(e) => setStopPct(Number(e.target.value) || 5)} style={{ width: '100%', height: 30, padding: '0 8px', marginTop: 2, borderRadius: 6, border: '1px solid var(--border-strong)', background: 'var(--bg)', color: 'var(--text)' }} />
                </label>
              </div>
              <div className="mono" style={{ fontSize: 12, marginTop: 8, fontWeight: 700 }}>
                Max Position: ₹{formatNumber(sizingPreview.recommendedAllocationInr, grouping, 0)} ({sizingPreview.allocationPctOfPortfolio}%){activeProfile.sizingDefaults.tranches > 1 ? ` · ₹${formatNumber(sizingPreview.perTrancheInr, grouping, 0)}/tranche (${activeProfile.sizingDefaults.tranches}x)` : ''}
              </div>
            </div>

            <div>
              <strong style={{ fontSize: 13 }}>4. When to Sell · Exit &amp; Review Rules</strong>
              <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 12, display: 'grid', gap: 4, color: 'var(--text-secondary)' }}>
                {activeProfile.exitRules.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
              <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 6 }}>
                Educational &amp; analytical rules only — not personalized SEBI investment advice.
              </div>
            </div>
          </div>
        )}
      </Card>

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
            <button type="button" className="btn" onClick={() => setSaveOpen((v) => !v)}>
              {saveOpen ? 'Close Save' : 'Save & Alert'}
            </button>
          </div>
          {saveOpen && (
            <div style={{ padding: 12, borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface)', display: 'grid', gap: 8 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                  type="text"
                  placeholder={`${activeProfile.label} Screen`}
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  style={{ height: 34, padding: '0 10px', borderRadius: 6, border: '1px solid var(--border-strong)', background: 'var(--bg)', color: 'var(--text)', minWidth: 220, flex: '1 1 220px' }}
                />
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                  <input type="checkbox" checked={saveAlert} onChange={(e) => setSaveAlert(e.target.checked)} />
                  Enable 20:00 IST daily alert
                </label>
                <button type="button" className="btn btn-primary btn-sm" disabled={saving || Boolean(syntaxWarning)} onClick={handleSaveScreen}>
                  {saving ? 'Saving...' : 'Save Screen'}
                </button>
              </div>
              {saveStatus && (
                <div style={{ fontSize: 12, color: saveStatus.tone === 'ok' ? 'var(--positive)' : 'var(--negative)' }}>
                  {saveStatus.msg}{' '}
                  {saveStatus.tone === 'err' && saveStatus.msg.includes('Sign in') && (
                    <Link href="/login" className="link-accent">Sign in →</Link>
                  )}
                  {saveStatus.id && (
                    <Link href={`/screens/${saveStatus.id}`} className="link-accent">Open screen →</Link>
                  )}
                </div>
              )}
            </div>
          )}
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
              {
                header: 'P/E',
                accessorKey: 'pe_ratio',
                cell: (i) => {
                  const row = i.row.original as Record<string, any>;
                  const safety = evaluateScreenerRowSafety(row);
                  return (
                    <div className="mono num" style={{ textAlign: 'right', color: safety.isNegativeOrNullPe ? 'var(--muted)' : undefined }}>
                      {safety.isNegativeOrNullPe ? 'N/M' : formatNumber(Number(i.getValue()), grouping, 2)}
                    </div>
                  );
                },
              },
              {
                header: 'ROCE %',
                accessorKey: 'roce',
                cell: (i) => {
                  const row = i.row.original as Record<string, any>;
                  const safety = evaluateScreenerRowSafety(row);
                  return (
                    <div className="mono num" style={{ textAlign: 'right', color: safety.isLender ? 'var(--muted)' : undefined }}>
                      {safety.roceDisplay}
                    </div>
                  );
                },
              },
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
