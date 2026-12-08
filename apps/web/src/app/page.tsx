'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAppSettings } from '@/components/Providers';
import { formatNumber } from '@/lib/format';
import { Card, ErrorState, SearchBox, Skeleton, Tag } from '@/components/Primitives';

const TOOLS = [
  { title: 'Formula Screener', desc: 'Query 4,900+ companies with AST-validated financial formulas.', href: '/screens', cta: 'Run a screen →', theme: 'card-theme-emerald', motif: 'filter' },
  { title: 'Forensic Scores', desc: 'Beneish 8-component M-Score, Altman Z, and Piotroski F-Score.', href: '/company/TCS#forensics', cta: 'Inspect scores →', theme: 'card-theme-crimson', motif: 'shield' },
  { title: 'Reverse DCF', desc: 'See what 10-year growth rate the current share price implies.', href: '/company/TCS#forensics', cta: 'Open valuation →', theme: 'card-theme-sapphire', motif: 'trend' },
  { title: 'Peer Comparison', desc: 'Compare sector peers against pinned industry median rows.', href: '/company/TCS#peers', cta: 'Compare peers →', theme: 'card-theme-violet', motif: 'layers' },
  { title: 'Shareholding', desc: 'Quarterly NSE promoter and public ownership trends.', href: '/company/TCS#ownership', cta: 'View ownership →', theme: 'card-theme-amber', motif: 'pie' },
  { title: '10-Year Financials', desc: 'Quarterly and annual P&L, Balance Sheet, and Cash Flow tables.', href: '/company/TCS#financials', cta: 'Read statements →', theme: 'card-theme-cyan', motif: 'table' },
  { title: 'Bulk & Block Deals', desc: 'Track exchange-reported large trades with client names and prices.', href: '/markets', cta: 'View deals →', theme: 'card-theme-magenta', motif: 'bolt' },
  { title: 'Excel & CSV Export', desc: 'Download 5-tab financial models and underlying chart data.', href: '/companies', cta: 'Browse equities →', theme: 'card-theme-gold', motif: 'grid' },
];

function getSectorThemeAndMotif(sector: string): { theme: string; motif: string } {
  const s = sector.toLowerCase();
  if (s.includes('financ')) return { theme: 'card-theme-sapphire', motif: 'vault' };
  if (s.includes('energy') || s.includes('power')) return { theme: 'card-theme-amber', motif: 'bolt' };
  if (s.includes('infra') || s.includes('capital')) return { theme: 'card-theme-gold', motif: 'layers' };
  if (s.includes('tech') || s.includes('it')) return { theme: 'card-theme-cyan', motif: 'chip' };
  if (s.includes('consumer') || s.includes('retail')) return { theme: 'card-theme-magenta', motif: 'pie' };
  if (s.includes('health') || s.includes('pharma')) return { theme: 'card-theme-emerald', motif: 'pulse' };
  if (s.includes('auto')) return { theme: 'card-theme-crimson', motif: 'trend' };
  if (s.includes('media') || s.includes('telecom')) return { theme: 'card-theme-violet', motif: 'signal' };
  if (s.includes('metal') || s.includes('mining')) return { theme: 'card-theme-gold', motif: 'shield' };
  if (s.includes('chemical')) return { theme: 'card-theme-emerald', motif: 'filter' };
  if (s.includes('textile')) return { theme: 'card-theme-magenta', motif: 'grid' };
  if (s.includes('logistic')) return { theme: 'card-theme-cyan', motif: 'trend' };
  return { theme: 'card-theme-sapphire', motif: 'layers' };
}

function CardMotif({ kind }: { kind: string }) {
  return (
    <svg className="feature-card-motif" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
      {kind === 'filter' && <path d="M10 16h44L38 34v14l-12 6V34L10 16z" strokeLinejoin="round" />}
      {kind === 'shield' && <path d="M32 8l20 8v14c0 13-8.5 22-20 26-11.5-4-20-13-20-26V16l20-8z" />}
      {kind === 'trend' && <><path d="M10 46l14-14 10 8 20-22" strokeLinecap="round" strokeLinejoin="round" /><path d="M42 18h12v12" strokeLinecap="round" strokeLinejoin="round" /></>}
      {kind === 'layers' && <><path d="M32 10l22 11-22 11-22-11 22-11z" /><path d="M10 33l22 11 22-11M10 44l22 11 22-11" /></>}
      {kind === 'pie' && <><circle cx="32" cy="32" r="20" /><path d="M32 12v20h20" /></>}
      {kind === 'table' && <><rect x="10" y="14" width="44" height="36" rx="4" /><path d="M10 26h44M26 26v24M40 26v24" /></>}
      {kind === 'bolt' && <path d="M36 8L16 36h14l-4 20 22-28H34l2-20z" strokeLinejoin="round" />}
      {kind === 'grid' && <><rect x="12" y="12" width="16" height="16" rx="3" /><rect x="36" y="12" width="16" height="16" rx="3" /><rect x="12" y="36" width="16" height="16" rx="3" /><rect x="36" y="36" width="16" height="16" rx="3" /></>}
      {kind === 'vault' && <><rect x="12" y="14" width="40" height="36" rx="4" /><circle cx="32" cy="32" r="9" /><path d="M32 23v18M23 32h18" /></>}
      {kind === 'chip' && <><rect x="18" y="18" width="28" height="28" rx="4" /><path d="M26 10v8M38 10v8M26 46v8M38 46v8M10 26h8M10 38h8M46 26h8M46 38h8" /></>}
      {kind === 'pulse' && <path d="M8 34h12l6-16 10 28 6-12h14" strokeLinecap="round" strokeLinejoin="round" />}
      {kind === 'signal' && <><circle cx="32" cy="44" r="4" fill="currentColor" /><path d="M20 34a17 17 0 0124 0M12 24a28 28 0 0140 0" strokeLinecap="round" /></>}
    </svg>
  );
}

const HERO_PILLS = [
  { label: 'TCS', href: '/company/TCS' },
  { label: 'SBIN', href: '/company/SBIN' },
  { label: 'HDFCBANK', href: '/company/HDFCBANK' },
  { label: 'RELIANCE', href: '/company/RELIANCE' },
  { label: 'High ROCE Screen', href: '/screens/1' },
  { label: 'Sector Heatmaps', href: '/sectors' },
];

function sectorToSlug(sector: string): string {
  return sector.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export default function HomePage() {
  const { grouping } = useAppSettings();
  const [digestEmail, setDigestEmail] = useState('');
  const [digestMsg, setDigestMsg] = useState('');
  const [feedFilter, setFeedFilter] = useState<'All' | 'Result' | 'Filing' | 'Bulk deal'>('All');

  const statusQ = useQuery({ queryKey: ['global-status'], queryFn: api.getStatus, refetchInterval: 60_000 });
  const overviewQ = useQuery({ queryKey: ['market-overview'], queryFn: api.getMarketOverview, refetchInterval: 60_000 });
  const sectorsQ = useQuery({ queryKey: ['sectors-all'], queryFn: api.getSectors });
  const feedQ = useQuery({ queryKey: ['home-feed'], queryFn: () => api.getFeed(6) });
  const dealsQ = useQuery({ queryKey: ['home-deals'], queryFn: api.getBulkDeals });
  const articlesQ = useQuery({
    queryKey: ['home-articles'],
    queryFn: async () => {
      const r = await fetch('/api/v1/feed/articles?limit=3');
      if (!r.ok) return [];
      return r.json() as Promise<Array<{ slug: string; title: string; category: string; mood?: string; read_time?: string }>>;
    },
  });
  const forumQ = useQuery({
    queryKey: ['home-forum'],
    queryFn: async () => {
      const r = await fetch('/api/v1/forum/threads?limit=3');
      if (!r.ok) return [];
      const d = (await r.json()) as { threads?: Array<{ id: number; title: string; category: string; symbol?: string; reply_count: number; upvotes: number }> };
      return d.threads || [];
    },
  });

  const asOf = statusQ.data?.datasets?.prices?.as_of || 'EOD';
  const istTime = statusQ.data?.generated_at
    ? `${new Date(statusQ.data.generated_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })} IST`
    : asOf;
  const syncedTime = overviewQ.dataUpdatedAt
    ? new Date(overviewQ.dataUpdatedAt).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })
    : 'EOD';

  const allFeedRows = [
    ...(feedQ.data || []).slice(0, 4).map((f) => ({
      type: (f.category === 'ANNUAL_REPORT' ? 'Result' : 'Filing') as 'Result' | 'Filing',
      date: f.date.slice(0, 10),
      symbol: f.symbol,
      text: f.title,
    })),
    ...(dealsQ.data || []).slice(0, 4).map((d) => ({
      type: 'Bulk deal' as const,
      date: d.deal_date.slice(0, 10),
      symbol: d.symbol,
      text: `${d.client_name.replace(/\s+\.\s*/g, '. ').replace(/\s+/g, ' ').trim()} · ${d.deal_type} ₹${formatNumber(d.value_cr, grouping)} Cr`,
    })),
  ];
  const feedRows = (feedFilter === 'All' ? allFeedRows : allFeedRows.filter((r) => r.type === feedFilter)).slice(0, 6);

  return (
    <div>
      {/* Hero */}
      <section className="band-full band-hero">
        <div className="container">
          <h1>
            Read the{' '}
            <span className="tagline-word tagline-word-1">
              numbers<span className="tagline-glyph" aria-hidden="true"> ▲</span>
            </span>{' '}
            behind the{' '}
            <span className="tagline-word tagline-word-2">
              numbers<span className="tagline-glyph" aria-hidden="true"> ▼</span>.
            </span>
          </h1>
          <p>Forensic scores, reverse DCF, and 10 years of Indian filings — end-of-day data from NSE and BSE.</p>
          <SearchBox />
          <div className="hero-pills" aria-label="Quick research shortcuts">
            {HERO_PILLS.map((pill) => (
              <Link key={pill.label} href={pill.href} className="hero-pill">
                {pill.label}
              </Link>
            ))}
          </div>
          <div style={{ marginTop: 14, fontSize: 12, color: '#E2E8F0' }}>
            Data as of {istTime} · End-of-day NSE &amp; BSE filings
          </div>
        </div>
      </section>

      <div className="container">
        {/* 5-Column Data Trust Strip */}
        <section className="section-gap">
          {overviewQ.isError ? (
            <ErrorState message={overviewQ.error.message} onRetry={() => overviewQ.refetch()} />
          ) : (
            <div className="card card-surface trust-strip-5">
              <div>
                <div style={{ fontSize: 11, color: 'var(--muted)', textTransform: 'uppercase' }}>Exchange Sources</div>
                <div style={{ fontWeight: 700, marginTop: 4 }}>NSE Bhavcopy · BSE · XBRL</div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'var(--muted)', textTransform: 'uppercase' }}>Listed Coverage</div>
                <div className="mono" style={{ fontWeight: 700, marginTop: 4 }}>
                  {overviewQ.data ? formatNumber(overviewQ.data.marketOverview.totalListedTracked, grouping) : <Skeleton height={18} />}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'var(--muted)', textTransform: 'uppercase' }}>Total Market Cap</div>
                <div className="mono" style={{ fontWeight: 700, marginTop: 4 }}>
                  {overviewQ.data
                    ? `₹ ${(overviewQ.data.marketOverview.totalMarketCapCr / 100000).toFixed(1)} L Cr`
                    : <Skeleton height={18} />}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'var(--muted)', textTransform: 'uppercase' }}>Median P/E · Median ROCE</div>
                <div className="mono" style={{ fontWeight: 700, marginTop: 4 }}>
                  {overviewQ.data
                    ? `${overviewQ.data.marketOverview.marketPE.toFixed(1)} · ${overviewQ.data.marketOverview.marketROCE.toFixed(1)}%`
                    : <Skeleton height={18} />}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'var(--muted)', textTransform: 'uppercase', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Last Synced</span>
                  <span style={{ color: 'var(--positive)', fontWeight: 700 }}>● EOD {syncedTime} IST</span>
                </div>
                <div style={{ fontWeight: 700, marginTop: 4 }}>
                  {asOf} · <Link href="/methodology" className="link-accent">How we calculate</Link>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Browse by Alphabet */}
        <section className="section-gap card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Browse by alphabet:
            </span>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((letter) => (
                <Link
                  key={letter}
                  href={`/companies?q=${letter}`}
                  className="btn btn-sm"
                  style={{ minWidth: 32, padding: '4px 8px', fontSize: 12 }}
                >
                  {letter}
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Today's Market Feed */}
        <section className="section-gap card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
            <h2 className="serif-title" style={{ margin: 0, fontSize: 24 }}>Today&apos;s Market Feed</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {(['All', 'Result', 'Filing', 'Bulk deal'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`btn btn-sm ${feedFilter === cat ? 'btn-primary' : ''}`}
                  onClick={() => setFeedFilter(cat)}
                >
                  {cat}
                </button>
              ))}
              <Link href="/markets" className="link-accent" style={{ marginLeft: 4, fontSize: 13 }}>View all disclosures →</Link>
            </div>
          </div>
          {feedQ.isLoading ? (
            <Skeleton height={120} />
          ) : feedRows.length === 0 ? (
            <div className="empty-state" style={{ padding: 20 }}>
              <p style={{ margin: '0 0 10px', fontSize: 13, color: 'var(--muted)' }}>
                No {feedFilter.toLowerCase()} items in the latest snapshot.
              </p>
              <button type="button" className="btn btn-sm" onClick={() => setFeedFilter('All')}>
                Show all disclosures
              </button>
            </div>
          ) : (
            <div>
              {feedRows.map((row, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    padding: '10px 0',
                    borderBottom: idx < feedRows.length - 1 ? '1px solid var(--border)' : 'none',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <Tag>{row.type} | {row.date}</Tag>
                    <Link href={`/company/${encodeURIComponent(row.symbol)}`} className="mono link-accent">
                      {row.symbol}
                    </Link>
                    <span>{row.text}</span>
                  </div>
                  <Link href={`/company/${encodeURIComponent(row.symbol)}`} className="link-accent" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
                    Open →
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Promise Band */}
      <section className="band-full band-promise">
        <div className="container">
          <h2>Audit-grade fundamentals, traced to every filing.</h2>
          <p style={{ maxWidth: 640, margin: '0 auto 20px', color: '#E2E8F0' }}>
            Every ratio, forensic flag, and valuation band traces back to dated NSE and BSE filings with zero floating-point drift.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link href="/company/TCS" className="btn btn-primary">Inspect sample teardown (TCS)</Link>
            <Link href="/methodology" className="btn" style={{ background: 'rgba(11,18,32,0.45)', color: '#FFFFFF', borderColor: 'rgba(255,255,255,0.6)' }}>
              Our methodology
            </Link>
          </div>
        </div>
      </section>

      <div className="container">
        {/* 8-Tile Research Tools Grid (4x2 balanced) */}
        <section className="section-gap card">
          <h2 className="serif-title" style={{ margin: '0 0 16px', fontSize: 24 }}>Research Tools</h2>
          <div className="grid-4">
            {TOOLS.map((t) => (
              <Card key={t.title} surface className={`feature-card ${t.theme}`}>
                <CardMotif kind={t.motif} />
                <div>
                  <h3 style={{ margin: '0 0 8px', fontSize: 16 }}>{t.title}</h3>
                  <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.55 }}>{t.desc}</p>
                </div>
                <Link href={t.href} className="link-accent" style={{ fontSize: 13 }}>{t.cta}</Link>
              </Card>
            ))}
          </div>
        </section>

        {/* Sectors & Medians */}
        <section className="section-gap card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
            <h2 className="serif-title" style={{ margin: 0, fontSize: 24 }}>Sectors &amp; Medians</h2>
            <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
              <Link href="/sectors" className="link-accent" style={{ fontSize: 13 }}>Interactive Sector Heatmap →</Link>
              <Link href="/companies" className="link-accent" style={{ fontSize: 13 }}>Browse directory →</Link>
            </div>
          </div>
          {sectorsQ.isLoading ? (
            <Skeleton height={160} />
          ) : sectorsQ.isError ? (
            <ErrorState message={sectorsQ.error.message} onRetry={() => sectorsQ.refetch()} />
          ) : (
            <div className="grid-4">
              {(sectorsQ.data || []).slice(0, 12).map((s) => {
                const { theme, motif } = getSectorThemeAndMotif(s.sector);
                return (
                <Link
                  key={s.sector}
                  href={`/sectors/${s.slug || sectorToSlug(s.sector)}`}
                  className={`card card-surface feature-card ${theme}`}
                  style={{ textDecoration: 'none', color: 'inherit' }}
                >
                  <CardMotif kind={motif} />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 16, lineHeight: 1.35, marginBottom: 8 }}>{s.sector}</div>
                    <div className="mono" style={{ fontSize: 12, color: 'var(--muted)' }}>
                      {formatNumber(s.company_count, grouping)} listed companies
                    </div>
                  </div>
                  <div className="mono" style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between', gap: 8, borderTop: '1px solid var(--border)', paddingTop: 10 }}>
                    <span>P/E {s.avg_pe ? Number(s.avg_pe).toFixed(1) : '—'}</span>
                    <span>ROCE {s.avg_roce ? `${Number(s.avg_roce).toFixed(1)}%` : '—'}</span>
                    <span style={{ color: 'var(--accent)', fontWeight: 700 }}>Study →</span>
                  </div>
                </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* Research Playbooks & Community Spotlight */}
        <section className="section-gap" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
          <Card>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h2 className="serif-title" style={{ margin: 0, fontSize: 22 }}>Research Blog &amp; Market Mood</h2>
              <Link href="/blog" className="link-accent" style={{ fontSize: 13 }}>All 25+ articles →</Link>
            </div>
            <div style={{ display: 'grid', gap: 10 }}>
              {(articlesQ.data || []).slice(0, 3).map((a) => (
                <Link key={a.slug} href={`/blog/${a.slug}`} style={{ textDecoration: 'none', color: 'inherit', padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 4 }}>
                    <Tag>{a.category}</Tag>
                    {a.read_time && <span style={{ fontSize: 11, color: 'var(--muted)' }}>{a.read_time}</span>}
                  </div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{a.title}</div>
                </Link>
              ))}
            </div>
          </Card>

          <Card>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h2 className="serif-title" style={{ margin: 0, fontSize: 22 }}>Community Discussions</h2>
              <Link href="/community" className="link-accent" style={{ fontSize: 13 }}>Open forum →</Link>
            </div>
            <div style={{ display: 'grid', gap: 10 }}>
              {(forumQ.data || []).length === 0 ? (
                <div className="empty-state" style={{ padding: 18 }}>
                  <p style={{ margin: '0 0 10px', fontSize: 13, color: 'var(--muted)' }}>
                    No public threads yet. Start a fundamental thesis, earnings breakdown, or valuation Q&amp;A.
                  </p>
                  <Link href="/community" className="btn btn-sm btn-primary" style={{ textDecoration: 'none' }}>
                    Start a discussion →
                  </Link>
                </div>
              ) : (
                (forumQ.data || []).slice(0, 3).map((t) => (
                  <Link key={t.id} href={`/community/${t.id}`} style={{ textDecoration: 'none', color: 'inherit', padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 4 }}>
                      <Tag>{t.category}</Tag>
                      {t.symbol && <span className="mono" style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)' }}>${t.symbol}</span>}
                      <span style={{ fontSize: 11, color: 'var(--muted)' }}>▲ {t.upvotes} · {t.reply_count} replies</span>
                    </div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{t.title}</div>
                  </Link>
                ))
              )}
            </div>
          </Card>
        </section>
      </div>

      {/* Case Files */}
      <section id="case-files" className="band-full band-casefiles">
        <div className="container">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
            <h2 className="serif-title" style={{ margin: 0, fontSize: 28 }}>Case Files: Public Filing Red Flags</h2>
            <span style={{ fontSize: 12, color: '#CBD5E1' }}>Outcome-led historical studies</span>
          </div>
          <div className="grid-3">
            <div className="card tool-card" style={{ background: '#111A2E', borderColor: '#1E293B', color: '#E5E7EB' }}>
              <div>
                <Tag>Case File | Ownership</Tag>
                <h3 style={{ margin: '10px 0 8px', fontSize: 16, color: '#FFFFFF' }}>
                  Promoter pledge rose from 8% to 41% in six quarters before the price fell 60%
                </h3>
                <p style={{ fontSize: 13, color: '#CBD5E1', margin: 0 }}>
                  Tracking quarterly NSE shareholding pledge disclosures alongside interest coverage.
                </p>
              </div>
              <Link href="/company/TCS?study=pledge#ownership" style={{ color: '#2DD4BF', fontWeight: 600, textDecoration: 'none' }}>
                Try ownership tracker on TCS →
              </Link>
            </div>
            <div className="card tool-card" style={{ background: '#111A2E', borderColor: '#1E293B', color: '#E5E7EB' }}>
              <div>
                <Tag>Case File | Cash Flow</Tag>
                <h3 style={{ margin: '10px 0 8px', fontSize: 16, color: '#FFFFFF' }}>
                  Cash flow lagged profit for four straight years before the restatement
                </h3>
                <p style={{ fontSize: 13, color: '#CBD5E1', margin: 0 }}>
                  Comparing cumulative CFO against PAT and Beneish Accruals across annual filings.
                </p>
              </div>
              <Link href="/company/INFY?study=beneish#forensics" style={{ color: '#2DD4BF', fontWeight: 600, textDecoration: 'none' }}>
                Try Beneish M-Score on INFY →
              </Link>
            </div>
            <div className="card tool-card" style={{ background: '#111A2E', borderColor: '#1E293B', color: '#E5E7EB' }}>
              <div>
                <Tag>Case File | Valuation</Tag>
                <h3 style={{ margin: '10px 0 8px', fontSize: 16, color: '#FFFFFF' }}>
                  Implied 28% 10-year FCF CAGR left zero margin of safety when growth slowed to 11%
                </h3>
                <p style={{ fontSize: 13, color: '#CBD5E1', margin: 0 }}>
                  Using Reverse DCF sensitivity tables to separate expectations from pricing.
                </p>
              </div>
              <Link href="/company/ABB?study=rdcf#forensics" style={{ color: '#2DD4BF', fontWeight: 600, textDecoration: 'none' }}>
                Try Reverse DCF on ABB →
              </Link>
            </div>
          </div>
          <p style={{ marginTop: 14, fontSize: 12, color: '#CBD5E1' }}>
            Educational analysis of public filings, not an investment recommendation.
          </p>
        </div>
      </section>

      {/* Digest CTA Band */}
      <section className="band-full band-digest">
        <div className="container">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
            <div>
              <h2 className="serif-title" style={{ margin: '0 0 6px', fontSize: 28, color: '#FFFFFF' }}>Daily End-of-Day Digest</h2>
              <p style={{ margin: 0, color: '#E2E8F0' }}>Receive NSE/BSE results, bulk deals, and forensic flags after market close.</p>
            </div>
            <form
              style={{ display: 'flex', gap: 8, flexWrap: 'wrap', flex: '0 1 auto' }}
              onSubmit={async (e) => {
                e.preventDefault();
                if (!digestEmail.trim()) return;
                try {
                  const r = await fetch('/api/v1/feed/digest-subscribe', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email: digestEmail.trim() }),
                  });
                  if (r.ok) {
                    setDigestMsg(`Subscribed ${digestEmail.trim()} for the daily EOD digest.`);
                    setDigestEmail('');
                  } else {
                    setDigestMsg('Please enter a valid email address.');
                  }
                } catch {
                  setDigestMsg('Could not subscribe right now.');
                }
              }}
            >
              <input
                type="email"
                required
                aria-label="Email for daily digest"
                placeholder="you@example.com"
                value={digestEmail}
                onChange={(e) => setDigestEmail(e.target.value)}
                style={{ height: 44, padding: '0 14px', borderRadius: 6, border: 'none', minWidth: 220, flex: '1 1 220px' }}
              />
              <button type="submit" className="btn" style={{ background: '#0B1220', color: '#FFFFFF', borderColor: '#0B1220', height: 44 }}>
                Subscribe
              </button>
            </form>
          </div>
          {digestMsg && <p style={{ margin: '10px 0 0', fontSize: 13, color: '#FFFFFF' }}>{digestMsg}</p>}
        </div>
      </section>
    </div>
  );
}
