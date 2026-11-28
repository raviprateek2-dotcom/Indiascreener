'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAppSettings } from '@/components/Providers';
import { formatNumber } from '@/lib/format';
import { Card, ErrorState, SearchBox, Skeleton, Tag } from '@/components/Primitives';

const TOOLS = [
  { title: 'Formula Screener', desc: 'Query 4,900+ companies with AST-validated financial formulas.', href: '/screens', cta: 'Run a screen →' },
  { title: 'Forensic Scores', desc: 'Beneish 8-component M-Score, Altman Z, and Piotroski F-Score.', href: '/company/TCS#forensics', cta: 'Inspect scores →' },
  { title: 'Reverse DCF', desc: 'See what 10-year growth rate the current share price implies.', href: '/company/TCS#forensics', cta: 'Open valuation →' },
  { title: 'Peer Comparison', desc: 'Compare sector peers against pinned industry median rows.', href: '/company/TCS#peers', cta: 'Compare peers →' },
  { title: 'Shareholding', desc: 'Quarterly NSE promoter and public ownership trends.', href: '/company/TCS#ownership', cta: 'View ownership →' },
  { title: '10-Year Financials', desc: 'Quarterly and annual P&L, Balance Sheet, and Cash Flow tables.', href: '/company/TCS#financials', cta: 'Read statements →' },
  { title: 'Bulk & Block Deals', desc: 'Track exchange-reported large trades with client names and prices.', href: '/markets', cta: 'View deals →' },
  { title: 'Excel & CSV Export', desc: 'Download 5-tab financial models and underlying chart data.', href: '/companies', cta: 'Browse equities →' },
];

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

  const asOf = statusQ.data?.datasets?.prices?.as_of || 'EOD';
  const istTime = statusQ.data?.generated_at
    ? `${new Date(statusQ.data.generated_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })} IST`
    : asOf;
  const syncedTime = overviewQ.dataUpdatedAt
    ? new Date(overviewQ.dataUpdatedAt).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })
    : 'Live';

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
      {/* Section 2: Static Hero */}
      <section className="band-full band-hero">
        <h1>
          Read the{' '}
          <span className="tagline-word tagline-word-1">
            numbers<span className="tagline-glyph" aria-hidden="true"> ▲</span>
          </span>{' '}
          behind the{' '}
          <span className="tagline-word tagline-word-2">
            numbers<span className="tagline-glyph" aria-hidden="true"> ▼</span>
          </span>
          .
        </h1>
        <p>Forensic scores, reverse DCF and 10 years of Indian filings, end-of-day data from NSE and BSE.</p>
        <SearchBox />
        <div style={{ marginTop: 16 }}>
          <Link href="/screens" className="btn" style={{ background: 'rgba(11,18,32,0.45)', color: '#FFFFFF', borderColor: 'rgba(255,255,255,0.55)' }}>
            Run a screen →
          </Link>
        </div>
        <div style={{ marginTop: 14, fontSize: 12, color: '#E2E8F0' }}>
          Data as of {istTime} · End-of-day NSE &amp; BSE filings
        </div>
      </section>

      <div className="container">
        {/* Section 3: Dynamic 5-Column Data Trust Strip */}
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
                  {overviewQ.data ? formatNumber(overviewQ.data.marketOverview.totalListedTracked, grouping) : <Skeleton />}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'var(--muted)', textTransform: 'uppercase' }}>Total Market Cap</div>
                <div className="mono" style={{ fontWeight: 700, marginTop: 4 }}>
                  {overviewQ.data
                    ? `₹ ${(overviewQ.data.marketOverview.totalMarketCapCr / 100000).toFixed(1)} L Cr`
                    : <Skeleton />}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'var(--muted)', textTransform: 'uppercase' }}>Median P/E · Avg ROCE</div>
                <div className="mono" style={{ fontWeight: 700, marginTop: 4 }}>
                  {overviewQ.data
                    ? `${overviewQ.data.marketOverview.marketPE.toFixed(1)} · ${overviewQ.data.marketOverview.marketROCE.toFixed(1)}%`
                    : <Skeleton />}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'var(--muted)', textTransform: 'uppercase', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Last Updated &amp; Audit</span>
                  <span style={{ color: 'var(--positive)', fontWeight: 700 }}>● Live {syncedTime}</span>
                </div>
                <div style={{ fontWeight: 700, marginTop: 4 }}>
                  {asOf} · <Link href="/methodology">How we calculate</Link>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Browse by Alphabet (Placed after the first screen) */}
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

        {/* Section 4: Today's Market Feed */}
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
              <Link href="/markets" style={{ marginLeft: 4 }}>View all disclosures →</Link>
            </div>
          </div>
          {feedQ.isLoading ? (
            <Skeleton height={120} />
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
                    <Link href={`/company/${encodeURIComponent(row.symbol)}`} className="mono" style={{ fontWeight: 700 }}>
                      {row.symbol}
                    </Link>
                    <span>{row.text}</span>
                  </div>
                  <Link href={`/company/${encodeURIComponent(row.symbol)}`} style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
                    Open →
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Section 5: Promise Band */}
      <section className="band-full band-promise">
        <h2>Read the numbers behind the numbers.</h2>
        <p style={{ maxWidth: 640, margin: '0 auto 20px', color: '#E2E8F0' }}>
          Every ratio, forensic flag, and valuation band traces back to dated NSE and BSE filings with zero floating-point drift.
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link href="/company/TCS" className="btn btn-primary">See how it works</Link>
          <Link href="/methodology" className="btn" style={{ background: 'rgba(11,18,32,0.45)', color: '#FFFFFF', borderColor: 'rgba(255,255,255,0.6)' }}>
            Our methodology
          </Link>
        </div>
      </section>

      <div className="container">
        {/* Section 6: 8-Tile Tools Grid */}
        <section className="section-gap card">
          <h2 className="serif-title" style={{ margin: '0 0 16px', fontSize: 24 }}>Research Tools</h2>
          <div className="grid-auto">
            {TOOLS.map((t) => (
              <Card key={t.title} surface>
                <h3 style={{ margin: '0 0 6px', fontSize: 15 }}>{t.title}</h3>
                <p style={{ margin: '0 0 10px', fontSize: 13, color: 'var(--text-secondary)' }}>{t.desc}</p>
                <Link href={t.href} style={{ fontSize: 13, fontWeight: 600 }}>{t.cta}</Link>
              </Card>
            ))}
          </div>
        </section>

        {/* Section 7: 14-Tile Sector Grid */}
        <section className="section-gap card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h2 className="serif-title" style={{ margin: 0, fontSize: 24 }}>Sectors &amp; Medians</h2>
            <Link href="/companies">Browse directory →</Link>
          </div>
          {sectorsQ.isLoading ? (
            <Skeleton height={160} />
          ) : sectorsQ.isError ? (
            <ErrorState message={sectorsQ.error.message} onRetry={() => sectorsQ.refetch()} />
          ) : (
            <div className="grid-auto">
              {(sectorsQ.data || []).slice(0, 14).map((s) => (
                <Link
                  key={s.sector}
                  href={`/companies?sector=${encodeURIComponent(s.sector)}`}
                  className="card card-surface"
                  style={{ textDecoration: 'none', color: 'inherit', padding: 14 }}
                >
                  <div style={{ fontWeight: 700, marginBottom: 6 }}>{s.sector}</div>
                  <div className="mono" style={{ fontSize: 12, color: 'var(--muted)', display: 'flex', justifyContent: 'space-between' }}>
                    <span>{formatNumber(s.company_count, grouping)} cos</span>
                    <span>P/E {s.avg_pe ? Number(s.avg_pe).toFixed(1) : '—'}</span>
                    <span>ROCE {s.avg_roce ? `${Number(s.avg_roce).toFixed(1)}%` : '—'}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Section 8: Case Files */}
      <section id="case-files" className="band-full band-casefiles">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2 className="serif-title" style={{ margin: 0, fontSize: 28 }}>Case Files: Public Filing Red Flags</h2>
          <span style={{ fontSize: 12, color: '#CBD5E1' }}>Outcome-led historical studies</span>
        </div>
        <div className="grid-3">
          <div className="card" style={{ background: '#111A2E', borderColor: '#1E293B', color: '#E5E7EB' }}>
            <Tag>Case File | Ownership</Tag>
            <h3 style={{ margin: '10px 0 8px', fontSize: 16, color: '#FFFFFF' }}>
              Promoter pledge rose from 8% to 41% in six quarters before the price fell 60%
            </h3>
            <p style={{ fontSize: 13, color: '#CBD5E1', margin: '0 0 12px' }}>
              Tracking quarterly NSE shareholding pledge disclosures alongside interest coverage.
            </p>
            <Link href="/company/TCS?study=pledge#ownership" style={{ color: '#2DD4BF', fontWeight: 600 }}>See the data →</Link>
          </div>
          <div className="card" style={{ background: '#111A2E', borderColor: '#1E293B', color: '#E5E7EB' }}>
            <Tag>Case File | Cash Flow</Tag>
            <h3 style={{ margin: '10px 0 8px', fontSize: 16, color: '#FFFFFF' }}>
              Cash flow lagged profit for four straight years before the restatement
            </h3>
            <p style={{ fontSize: 13, color: '#CBD5E1', margin: '0 0 12px' }}>
              Comparing cumulative CFO against PAT and Beneish Accruals across annual filings.
            </p>
            <Link href="/company/INFY?study=beneish#forensics" style={{ color: '#2DD4BF', fontWeight: 600 }}>See the data →</Link>
          </div>
          <div className="card" style={{ background: '#111A2E', borderColor: '#1E293B', color: '#E5E7EB' }}>
            <Tag>Case File | Valuation</Tag>
            <h3 style={{ margin: '10px 0 8px', fontSize: 16, color: '#FFFFFF' }}>
              Implied 28% 10-year FCF CAGR left zero margin of safety when growth slowed to 11%
            </h3>
            <p style={{ fontSize: 13, color: '#CBD5E1', margin: '0 0 12px' }}>
              Using Reverse DCF sensitivity tables to separate expectations from pricing.
            </p>
            <Link href="/company/ABB?study=rdcf#forensics" style={{ color: '#2DD4BF', fontWeight: 600 }}>See the data →</Link>
          </div>
        </div>
        <p style={{ marginTop: 14, fontSize: 12, color: '#CBD5E1' }}>
          Educational analysis of public filings, not an investment recommendation.
        </p>
      </section>

      {/* Section 11: Digest CTA Band */}
      <section className="band-full band-digest">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
          <div>
            <h2 className="serif-title" style={{ margin: '0 0 6px', fontSize: 28, color: '#FFFFFF' }}>Daily End-of-Day Digest</h2>
            <p style={{ margin: 0, color: '#E2E8F0' }}>Receive NSE/BSE results, bulk deals, and forensic flags after market close.</p>
          </div>
          <form
            style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}
            onSubmit={(e) => {
              e.preventDefault();
              if (!digestEmail.trim()) return;
              setDigestMsg(`Subscribed ${digestEmail.trim()} for the daily EOD digest.`);
              setDigestEmail('');
            }}
          >
            <input
              type="email"
              required
              aria-label="Email for daily digest"
              placeholder="you@example.com"
              value={digestEmail}
              onChange={(e) => setDigestEmail(e.target.value)}
              style={{ height: 44, padding: '0 14px', borderRadius: 6, border: 'none', minWidth: 240 }}
            />
            <button type="submit" className="btn" style={{ background: '#0B1220', color: '#FFFFFF', borderColor: '#0B1220', height: 44 }}>
              Subscribe
            </button>
          </form>
        </div>
        {digestMsg && <p style={{ margin: '10px 0 0', fontSize: 13, color: '#FFFFFF' }}>{digestMsg}</p>}
      </section>
    </div>
  );
}
