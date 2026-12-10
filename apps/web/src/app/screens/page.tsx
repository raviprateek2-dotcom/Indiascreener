'use client';

import React, { Suspense, useMemo, useState } from 'react';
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

type SortKey = 'market_cap' | 'pe_ratio' | 'roce' | 'current_price';

function ScreensInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const { grouping } = useAppSettings();
  const urlFormula = sp.get('formula') || DEFAULT_FORMULA;
  const [draft, setDraft] = useState(urlFormula);
  const [cohortFilter, setCohortFilter] = useState('');
  const [selectedSymbols, setSelectedSymbols] = useState<string[]>([]);
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [showAllMetrics, setShowAllMetrics] = useState(false);
  const [metricQuery, setMetricQuery] = useState('');
  const [audienceMode, setAudienceMode] = useState<AudienceModeId>('mature_investor');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>('market_cap');
  const [portfolioInr, setPortfolioInr] = useState(500_000);
  const [riskPct, setRiskPct] = useState(1.0);
  const [stopPct, setStopPct] = useState(10);
  const [maxCapPct, setMaxCapPct] = useState(5);
  const [copiedMcp, setCopiedMcp] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [saveAlert, setSaveAlert] = useState(true);
  const [saveStatus, setSaveStatus] = useState<{ tone: 'ok' | 'err'; msg: string; id?: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const syntaxWarning = validateFormulaSyntax(draft);

  const activeProfile = SCREENER_4Q_PROFILES.find((p) => p.id === audienceMode) ?? SCREENER_4Q_PROFILES[0]!;
  const sizingPreview = calculatePositionSizing({
    portfolioValueInr: portfolioInr,
    riskPct,
    stopLossPct: stopPct,
    maxPositionPct: maxCapPct,
    tranches: activeProfile.sizingDefaults.tranches,
  });

  const mcpPromptText = `Use Indiscreener MCP (/mcp) with tool run_stock_screener for ${activeProfile.label} mode (${activeProfile.questionsAnswered.map((q) => QUESTION_LABELS[q]).join(', ')}).\nFormula: ${urlFormula}\nSizing cap: ${sizingPreview.allocationPctOfPortfolio}% (₹${sizingPreview.recommendedAllocationInr.toLocaleString('en-IN')}).\nApply exit checks: ${activeProfile.exitRules.join(' | ')}`;

  const handleCopyMcpPrompt = async () => {
    try {
      await navigator.clipboard.writeText(mcpPromptText);
      setCopiedMcp(true);
      setTimeout(() => setCopiedMcp(false), 1800);
    } catch {}
  };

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

  const sortedResults = useMemo(() => {
    const base = cohortFilter.trim()
      ? (runQ.data?.results || []).filter(
          (r) =>
            r.symbol.toLowerCase().includes(cohortFilter.trim().toLowerCase()) ||
            r.name.toLowerCase().includes(cohortFilter.trim().toLowerCase()),
        )
      : [...(runQ.data?.results || [])];
    return base.sort((a, b) => {
      const av = Number(a[sortBy] ?? -Infinity);
      const bv = Number(b[sortBy] ?? -Infinity);
      if (sortBy === 'pe_ratio') {
        const ap = Number.isFinite(av) && av > 0 ? av : Infinity;
        const bp = Number.isFinite(bv) && bv > 0 ? bv : Infinity;
        return ap - bp;
      }
      return (Number.isFinite(bv) ? bv : -Infinity) - (Number.isFinite(av) ? av : -Infinity);
    });
  }, [runQ.data, cohortFilter, sortBy]);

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
    if (!sortedResults.length) return;
    const csv = buildCsv(
      ['Symbol', 'Company', 'Price', 'Market Cap Cr', 'P/E', 'ROCE %', 'Suggested Cap %'],
      sortedResults.map((r) => [
        r.symbol,
        r.name,
        r.current_price,
        r.market_cap,
        r.pe_ratio,
        r.roce,
        `${sizingPreview.allocationPctOfPortfolio}%`,
      ]),
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'indiscreener-screen.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const primaryExitRule = activeProfile.exitRules[0] || 'Monitor quarterly filings';
  const EXPERTISE_META: Record<
    AudienceModeId,
    { level: string; audience: string; keyFilters: string; guardrail: string; avoidNote: string }
  > = {
    mature_investor: {
      level: 'Advanced · Fundamental',
      audience: 'Long-term compounder & valuation analysts',
      keyFilters: 'ROCE > 15% · D/E < 0.8 · MCap > ₹5,000 Cr · 0 < P/E < 35',
      guardrail: 'Exit on M-Score > -1.78, CFO < 70% PAT, or >200 bps OPM drop',
      avoidNote: 'Not for intraday trading; banks/NBFCs use ROE & P/B instead of ROCE',
    },
    mf_migrator: {
      level: 'Intermediate · Transition',
      audience: 'Mutual fund investors building a direct equity core',
      keyFilters: 'MCap > ₹25,000 Cr · ROE > 14% · D/E < 0.5 · Div Yield > 0.5%',
      guardrail: 'Max 5% per stock (20% sector cap) · Deploy in 3 staggered tranches',
      avoidNote: 'Trims automatically if a single winner grows past 8% portfolio weight',
    },
    mature_trader: {
      level: 'Advanced · Tactical',
      audience: 'Active swing & positional EOD participants',
      keyFilters: 'MCap > ₹2,000 Cr · Price > ₹50 · ROCE > 10% · Delivery >= 45%',
      guardrail: '1.0% portfolio risk/trade · -8% hard stop or 50-DMA breakdown',
      avoidNote: 'Uses EOD Bhavcopy & Delivery %; not an intraday tick/scalping terminal',
    },
    first_time: {
      level: 'Beginner · Guarded',
      audience: 'New market participants learning safely without noise',
      keyFilters: 'Mega-cap > ₹50,000 Cr · D/E < 0.3 · ROE > 15% · 0 < P/E < 40',
      guardrail: 'Strict 3% max per stock · Keep >= 70% in diversified index/MF funds',
      avoidNote: 'Blocks micro-caps, high-leverage firms, and loss-making companies',
    },
  };

  const SCREENER_TOOLS_GUIDE = [
    {
      name: '1. Audience Expertise Cards & AST Formula',
      tag: 'Step 1 · Discovery',
      bestFor: 'All Levels',
      whatItSolves: 'Eliminates blank-screen paralysis by pre-loading a 2–3 question filter set tuned to your skill level.',
      steps: [
        'Pick one of the 4 expertise cards above to auto-load its formula.',
        'Click "+ More Filters" to inspect or edit the SQL-safe AST formula.',
        'Use "Browse All Metrics ▾" to insert any of the 24 whitelisted ratios.',
      ],
      href: '#formulaInput',
    },
    {
      name: '2. Rules & Sizing Slide-Over Drawer',
      tag: 'Steps 2–4 · Risk & Exits',
      bestFor: 'MF Migrators & Traders',
      whatItSolves: 'Turns a raw list of matching stocks into exact rupee allocations, tranche sizes, and exit rules.',
      steps: [
        'Click "Rules & Sizing →" in the top bar.',
        'Enter your Portfolio (₹), Max Cap %, Risk Budget %, and Stop Distance %.',
        'Review the calculated Max Position ₹ and pre-committed Exit Checklist.',
      ],
      action: () => setDrawerOpen(true),
    },
    {
      name: '3. Peer Compare Basket',
      tag: 'Valuation Context',
      bestFor: 'Mature Investors',
      whatItSolves: 'Prevents buying an expensive laggard when a sector peer offers higher ROCE at a lower P/E.',
      steps: [
        'Tick 2–4 checkboxes in the "Compare" column of the results table.',
        'Click "Compare Selected →" to open the side-by-side matrix.',
        'Inspect Best/Worst metric tags and the normalized 1Y price chart.',
      ],
      href: '/compare',
    },
    {
      name: '4. Save Screen & 20:00 IST Alerts',
      tag: 'Automation',
      bestFor: 'Busy Investors',
      whatItSolves: 'Stops daily chart-watching by monitoring your formula automatically after market close.',
      steps: [
        'Click "Save & Alert" under the filter bar and name your screen.',
        'Keep "Enable 20:00 IST daily alert" checked and save.',
        'Receive in-app and email digests whenever new stocks qualify.',
      ],
      action: () => setSaveOpen(true),
    },
    {
      name: '5. Broker Holdings CSV Review',
      tag: 'Step 5 · Course-Correct',
      bestFor: 'Existing Equity Holders',
      whatItSolves: 'Audits your actual demat holdings against thesis-break rules without sharing broker passwords.',
      steps: [
        'Open Watchlist and select your broker (Zerodha, Groww, Upstox, Dhan, CDSL).',
        'Upload your exported Holdings CSV locally in the browser.',
        'Review Healthy vs. Review vs. Thesis Risk tags across every holding.',
      ],
      href: '/watchlist',
    },
    {
      name: '6. Remote MCP (/mcp) BYO-LLM',
      tag: 'AI / Agentic',
      bestFor: 'Claude & Power Users',
      whatItSolves: 'Lets your own AI assistant query 11 deterministic fundamental, filing, and sizing tools with provenance.',
      steps: [
        'Open "Rules & Sizing →" and click "Copy MCP Prompt".',
        'Connect Claude or your MCP client to https://indiscreener.vercel.app/mcp.',
        'Run follow-ups using get_company_snapshot, compare_peers, and explain_metric_formula.',
      ],
      action: () => setDrawerOpen(true),
    },
  ];

  return (
    <div className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
      <PageHeroBand
        title="4-Question Formula Screener"
        subtitle="Choose your expertise level to load a tailored 2–3 question workflow, deterministic sizing guardrails, exit rules, and Remote MCP (/mcp)."
        pills={['4 Expertise Cards', '2–3 Questions / Mode', 'WCAG AA+ Dual Theme']}
        motif="filter"
      />

      {/* ZONE 1 & 2: Elaborative Expertise Cards + Active 4-Question Strip */}
      <Card className="section-gap">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <div>
            <strong style={{ fontSize: 15 }}>Step 1: Choose Your Expertise Level &amp; Decision Lens</strong>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
              Each card answers 3 of the 4 core investing questions so you never get stuck in analysis paralysis.
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="mono" style={{ fontSize: 12, color: 'var(--muted)' }}>
              {runQ.data ? `${sortedResults.length} / ${runQ.data.total} matches` : 'Loading...'}
            </span>
            <select
              aria-label="Sort results by"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              style={{ height: 32, padding: '0 8px', borderRadius: 6, border: '1px solid var(--border-strong)', background: 'var(--bg)', color: 'var(--text)', fontSize: 12 }}
            >
              <option value="market_cap">Sort: Market Cap</option>
              <option value="pe_ratio">Sort: Lowest P/E</option>
              <option value="roce">Sort: Highest ROCE</option>
              <option value="current_price">Sort: Price</option>
            </select>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setDrawerOpen(true)}>
              Rules &amp; Sizing →
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 12, marginBottom: 12 }}>
          {SCREENER_4Q_PROFILES.map((p) => {
            const active = audienceMode === p.id;
            const meta = EXPERTISE_META[p.id];
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => selectAudienceMode(p.id)}
                aria-pressed={active}
                style={{
                  textAlign: 'left',
                  padding: 15,
                  borderRadius: 10,
                  border: active ? '2px solid var(--accent)' : '1px solid var(--border)',
                  background: active ? 'rgba(15, 118, 110, 0.08)' : 'var(--surface)',
                  color: 'inherit',
                  cursor: 'pointer',
                  display: 'grid',
                  gap: 8,
                  alignContent: 'space-between',
                }}
              >
                <div style={{ display: 'grid', gap: 5 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span className="mono" style={{ fontSize: 10, fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase' }}>
                      {meta.level}
                    </span>
                    <span className="mono" style={{ fontSize: 10, fontWeight: active ? 700 : 400, color: active ? 'var(--accent)' : 'var(--muted)' }}>
                      {active ? '✓ Active Lens' : p.fitTier}
                    </span>
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 700 }}>{p.label}</div>
                  <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                    <strong>Best for:</strong> {meta.audience}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45 }}>{p.summary}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)', padding: '6px 8px', borderRadius: 6, background: 'var(--bg)', border: '1px solid var(--border)' }}>
                    <div><strong>Filters:</strong> <span className="mono">{meta.keyFilters}</span></div>
                    <div style={{ marginTop: 3 }}><strong>Guardrail:</strong> {meta.guardrail}</div>
                    <div style={{ marginTop: 3, color: 'var(--muted)' }}><strong>Scope:</strong> {meta.avoidNote}</div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                  {p.questionsAnswered.map((q) => (
                    <span
                      key={q}
                      style={{
                        fontSize: 10,
                        padding: '2px 6px',
                        borderRadius: 999,
                        border: '1px solid var(--border-strong)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {QUESTION_LABELS[q]}
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>

        {/* Zone 2: Active 2-3 Questions Strip */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 600 }}>Active Questions:</span>
            {activeProfile.questionsAnswered.map((q) => (
              <Tag key={q} tone="good">{QUESTION_LABELS[q]}</Tag>
            ))}
          </div>
          <span style={{ fontSize: 12, color: 'var(--muted)' }}>{activeProfile.edgeCaseNote}</span>
        </div>
      </Card>

      {/* ZONE 3: Primary Filter Bar (+ More Filters progressive disclosure) */}
      <Card className="section-gap">
        <form onSubmit={handleRun} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: 12, color: 'var(--muted)' }}>Quick Presets:</span>
            {[
              { label: 'Blue-Chip Compounders', f: 'Market Capitalization > 25000 AND Return on capital employed > 18 AND Debt to equity < 0.5' },
              { label: 'Zero-Debt Dividend', f: 'Debt to equity < 0.1 AND Dividend Yield > 2 AND Return on equity > 12' },
              { label: 'GARP Quality', f: 'Price to Earning > 0 AND Price to Earning < 25 AND Return on capital employed > 15 AND Sales growth 5yr > 12' },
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
            <button type="button" className="btn-chip" onClick={() => setShowMoreFilters((v) => !v)}>
              {showMoreFilters ? '− Less Filters' : '+ More Filters'}
            </button>
            <button type="button" className="btn-chip" onClick={() => setSaveOpen((v) => !v)}>
              {saveOpen ? 'Close Save' : 'Save & Alert'}
            </button>
            {sortedResults.length > 0 && (
              <button type="button" className="btn-chip" onClick={exportCsv}>
                CSV
              </button>
            )}
          </div>

          {showMoreFilters && (
            <>
              <textarea
                id="formulaInput"
                aria-label="Screening Formula"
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
                <button type="button" className="btn-chip" onClick={() => setShowAllMetrics((v) => !v)}>
                  {showAllMetrics ? 'Hide Metric Catalog' : 'Browse All Metrics ▾'}
                </button>
              </div>
              {showAllMetrics && (
                <div style={{ padding: 10, borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface)' }}>
                  <input
                    type="text"
                    placeholder="Filter supported formula metrics (e.g. ROCE, Debt, Sales)..."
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
                <button type="submit" className="btn btn-primary btn-sm" disabled={Boolean(syntaxWarning)}>Run Query</button>
                <button type="button" className="btn btn-sm" onClick={() => { setDraft(DEFAULT_FORMULA); router.push(`/screens?formula=${encodeURIComponent(DEFAULT_FORMULA)}`); }}>
                  Reset Default
                </button>
              </div>
            </>
          )}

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

      {/* ZONE 4: Clean 7-Column Results Table */}
      <section className="section-gap">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <h2 className="serif-title" style={{ fontSize: 20, margin: 0 }}>
            Results ({sortedResults.length})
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
        ) : !runQ.data || sortedResults.length === 0 ? (
          <EmptyState
            title="No equities matched"
            message="Your formula returned zero matches. Relax a numeric threshold or switch audience mode."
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
              results={sortedResults}
              totalMatches={runQ.data.total}
              onApplyFormula={(next) => {
                setDraft(next);
                router.push(`/screens?formula=${encodeURIComponent(next)}`);
              }}
              cohortFilter={cohortFilter}
              onCohortFilterChange={setCohortFilter}
            />
            <DataTable
              data={sortedResults}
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
                  header: 'Company',
                  accessorKey: 'symbol',
                  cell: (i) => {
                    const row = i.row.original as Record<string, any>;
                    return (
                      <div>
                        <Link href={`/company/${String(i.getValue())}`} className="mono" style={{ fontWeight: 700 }}>
                          {String(i.getValue())}
                        </Link>
                        <div style={{ fontSize: 11, color: 'var(--muted)' }}>{row.name}</div>
                      </div>
                    );
                  },
                },
                {
                  header: 'Price ₹',
                  accessorKey: 'current_price',
                  cell: (i) => <div className="mono num" style={{ textAlign: 'right' }}>{formatNumber(i.getValue() as number, grouping, 2)}</div>,
                },
                {
                  header: 'P/E',
                  accessorKey: 'pe_ratio',
                  cell: (i) => {
                    const safety = evaluateScreenerRowSafety(i.row.original as Record<string, any>);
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
                    const safety = evaluateScreenerRowSafety(i.row.original as Record<string, any>);
                    return (
                      <div className="mono num" style={{ textAlign: 'right', color: safety.isLender ? 'var(--muted)' : undefined }}>
                        {safety.roceDisplay}
                      </div>
                    );
                  },
                },
                {
                  header: 'Suggested Cap',
                  accessorKey: 'market_cap',
                  cell: () => (
                    <div className="mono num" style={{ textAlign: 'right' }}>
                      {activeProfile.questionsAnswered.includes('HOW_MUCH') ? `≤ ${sizingPreview.allocationPctOfPortfolio}%` : '—'}
                    </div>
                  ),
                },
                {
                  header: 'Exit / Watch Rule',
                  accessorKey: 'sector',
                  cell: () => (
                    <span style={{ fontSize: 11, color: 'var(--text-secondary)' }} title={primaryExitRule}>
                      {primaryExitRule.slice(0, 48)}…
                    </span>
                  ),
                },
              ]}
            />
          </>
        )}
      </section>

      {savedQ.data && savedQ.data.length > 0 && (
        <section className="section-gap">
          <h2 className="serif-title" style={{ fontSize: 20, marginBottom: 12 }}>Screener Tools &amp; How to Use Each</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12, marginBottom: 24 }}>
            {SCREENER_TOOLS_GUIDE.map((tool) => (
              <Card key={tool.name}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
                  <Tag tone="good">{tool.tag}</Tag>
                  <span style={{ fontSize: 11, color: 'var(--muted)' }}>{tool.bestFor}</span>
                </div>
                <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 6 }}>{tool.name}</div>
                <p style={{ margin: '0 0 8px', fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{tool.whatItSolves}</p>
                <ol style={{ margin: '0 0 12px', paddingLeft: 18, fontSize: 12, color: 'var(--muted)', display: 'grid', gap: 3 }}>
                  {tool.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                {tool.href ? (
                  <Link href={tool.href} className="link-accent" style={{ fontSize: 12, fontWeight: 600 }}>
                    Open tool →
                  </Link>
                ) : (
                  <button type="button" className="btn-chip" onClick={tool.action}>
                    Launch tool →
                  </button>
                )}
              </Card>
            ))}
          </div>

          <h2 className="serif-title" style={{ fontSize: 20, marginBottom: 12 }}>Prebuilt Screens</h2>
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

      {/* Slide-Over Rules, Sizing & MCP Drawer */}
      {drawerOpen && (
        <div
          className="cmd-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Decision Rules, Sizing and MCP Prompt"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerOpen(false);
          }}
        >
          <div
            className="card"
            style={{
              position: 'fixed',
              top: 0,
              right: 0,
              bottom: 0,
              width: 'min(440px, 100vw)',
              overflowY: 'auto',
              borderRadius: 0,
              padding: 20,
              display: 'grid',
              gap: 16,
              alignContent: 'start',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong className="serif-title" style={{ fontSize: 19 }}>{activeProfile.label} · Rules &amp; Sizing</strong>
              <button type="button" className="btn btn-sm" onClick={() => setDrawerOpen(false)}>Esc</button>
            </div>

            <div>
              <strong style={{ fontSize: 13 }}>Question Rule Mapping ({activeProfile.questionsAnswered.length}/4 Answered)</strong>
              <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 12, display: 'grid', gap: 6, color: 'var(--text-secondary)' }}>
                {activeProfile.questionRules.map((qr) => (
                  <li key={qr.question}>
                    <strong>{QUESTION_LABELS[qr.question]}:</strong> {qr.rule}
                  </li>
                ))}
              </ul>
              <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 6 }}>{activeProfile.edgeCaseNote}</div>
            </div>

            <div style={{ paddingTop: 10, borderTop: '1px solid var(--border)' }}>
              <strong style={{ fontSize: 13 }}>3. How Much to Buy · Sizing Guardrails</strong>
              <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>{activeProfile.sizingDefaults.guidance}</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, marginTop: 8 }}>
                <label style={{ fontSize: 11 }}>
                  Portfolio (₹)
                  <input type="number" min={1000} step={10000} value={portfolioInr} onChange={(e) => setPortfolioInr(Number(e.target.value) || 0)} style={{ width: '100%', height: 32, padding: '0 8px', marginTop: 2, borderRadius: 6, border: '1px solid var(--border-strong)', background: 'var(--bg)', color: 'var(--text)' }} />
                </label>
                <label style={{ fontSize: 11 }}>
                  Max Cap (%)
                  <input type="number" min={1} max={25} step={0.5} value={maxCapPct} onChange={(e) => setMaxCapPct(Number(e.target.value) || 1)} style={{ width: '100%', height: 32, padding: '0 8px', marginTop: 2, borderRadius: 6, border: '1px solid var(--border-strong)', background: 'var(--bg)', color: 'var(--text)' }} />
                </label>
                <label style={{ fontSize: 11 }}>
                  Risk Budget (%)
                  <input type="number" min={0.1} max={5} step={0.1} value={riskPct} onChange={(e) => setRiskPct(Number(e.target.value) || 0.5)} style={{ width: '100%', height: 32, padding: '0 8px', marginTop: 2, borderRadius: 6, border: '1px solid var(--border-strong)', background: 'var(--bg)', color: 'var(--text)' }} />
                </label>
                <label style={{ fontSize: 11 }}>
                  Stop Distance (%)
                  <input type="number" min={1} max={50} step={1} value={stopPct} onChange={(e) => setStopPct(Number(e.target.value) || 5)} style={{ width: '100%', height: 32, padding: '0 8px', marginTop: 2, borderRadius: 6, border: '1px solid var(--border-strong)', background: 'var(--bg)', color: 'var(--text)' }} />
                </label>
              </div>
              <div className="mono" style={{ fontSize: 12, marginTop: 8, fontWeight: 700 }}>
                Max Position: ₹{formatNumber(sizingPreview.recommendedAllocationInr, grouping, 0)} ({sizingPreview.allocationPctOfPortfolio}%){activeProfile.sizingDefaults.tranches > 1 ? ` · ₹${formatNumber(sizingPreview.perTrancheInr, grouping, 0)}/tranche (${activeProfile.sizingDefaults.tranches}x)` : ''}
              </div>
            </div>

            <div style={{ paddingTop: 10, borderTop: '1px solid var(--border)' }}>
              <strong style={{ fontSize: 13 }}>4. When to Sell · Exit &amp; Review Rules</strong>
              <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 12, display: 'grid', gap: 4, color: 'var(--text-secondary)' }}>
                {activeProfile.exitRules.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
            </div>

            <div style={{ paddingTop: 10, borderTop: '1px solid var(--border)' }}>
              <strong style={{ fontSize: 13 }}>BYO-LLM / Remote MCP (/mcp)</strong>
              <p style={{ margin: '4px 0 8px', fontSize: 12, color: 'var(--muted)' }}>
                Copy this prompt into Claude or any MCP client connected to <code className="mono">/mcp</code>:
              </p>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleCopyMcpPrompt}>
                {copiedMcp ? '✓ Copied MCP Prompt' : 'Copy MCP Prompt'}
              </button>
            </div>

            <div style={{ padding: 10, borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface)', fontSize: 11, color: 'var(--text-secondary)' }}>
              <strong>{HNI_COUNTER_GUIDANCE.segment} ({HNI_COUNTER_GUIDANCE.stance}):</strong> {HNI_COUNTER_GUIDANCE.message}
              <div style={{ marginTop: 6, color: 'var(--muted)' }}>
                Analytical &amp; educational rules only — not personalized investment advice under SEBI (RA) Regulations, 2014.
              </div>
            </div>
          </div>
        </div>
      )}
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
