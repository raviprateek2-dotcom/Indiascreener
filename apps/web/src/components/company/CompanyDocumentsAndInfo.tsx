'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useAppSettings } from '@/components/Providers';
import { Card } from '@/components/Primitives';
import { formatCurrencyCr, formatNumber, formatPercent } from '@/lib/format';

type DocTab = 'all' | 'results' | 'annual' | 'exchange';

export function CompanyDocumentsAndInfo({
  symbol,
  company,
  ttmRatios,
  documents,
}: {
  symbol: string;
  company: Record<string, any>;
  ttmRatios: Record<string, any>;
  documents: Array<Record<string, any>>;
}) {
  const { grouping } = useAppSettings();
  const [docTab, setDocTab] = useState<DocTab>('all');
  const [showAllDocs, setShowAllDocs] = useState(false);

  const categorized = useMemo(() => {
    const results: Array<Record<string, any>> = [];
    const annual: Array<Record<string, any>> = [];
    const exchange: Array<Record<string, any>> = [];
    for (const d of documents || []) {
      const title = String(d.title || '').toLowerCase();
      const docType = String(d.doc_type || d.category || '').toLowerCase();
      if (/annual\s*report/i.test(title)) annual.push(d);
      else if (/result|quarter|integrated\s*filing/i.test(title) || /result/i.test(docType)) results.push(d);
      else exchange.push(d);
    }
    return { all: documents || [], results, annual, exchange };
  }, [documents]);

  const activeDocs = categorized[docTab];
  const visibleDocs = showAllDocs ? activeDocs : activeDocs.slice(0, 6);

  const mcapCr = company.market_cap ? Number(company.market_cap) : null;
  const faqs = [
    {
      q: `What does ${company.name} do?`,
      a: company.about || `${company.name} (${symbol}) operates in the ${company.sector || 'Indian equity'} sector${company.industry ? ` (${company.industry})` : ''}.`,
    },
    {
      q: `Where is ${company.name} (${symbol}) listed?`,
      a: `NSE symbol: ${company.nse_symbol || symbol}${company.bse_code ? ` · BSE code: ${company.bse_code}` : ''}${company.isin ? ` · ISIN: ${company.isin}` : ''}.`,
    },
    {
      q: `What is the market capitalisation and P/E of ${symbol}?`,
      a: `As of ${String(company.as_of || 'latest EOD').slice(0, 10)}, market cap is ${formatCurrencyCr(mcapCr, grouping)} and trailing P/E is ${formatNumber(ttmRatios.pe_ratio, grouping, 2)}.`,
    },
    {
      q: `What is the 52-week high and low of ${symbol}?`,
      a: `Trailing 252-session EOD range: ₹${formatNumber(company.low_52w, grouping, 2)} (low) to ₹${formatNumber(company.high_52w, grouping, 2)} (high).`,
    },
    {
      q: `What is the Return on Equity (ROE) and Dividend Yield of ${symbol}?`,
      a: `Trailing ROE is ${formatPercent(ttmRatios.roe)} and Dividend Yield is ${formatPercent(ttmRatios.dividend_yield)}.`,
    },
  ];

  return (
    <>
      {/* Tabbed Documents */}
      <Card id="documents">
        <h2 className="serif-title" style={{ margin: 0, fontSize: 22, marginBottom: 14 }}>
          Documents &amp; Exchange Filings
        </h2>
        <div className="doc-tabs-bar" role="tablist">
          {(
            [
              { id: 'all', label: `All (${categorized.all.length})` },
              { id: 'results', label: `Results (${categorized.results.length})` },
              { id: 'annual', label: `Annual reports (${categorized.annual.length})` },
              { id: 'exchange', label: `Exchange filings (${categorized.exchange.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={docTab === t.id}
              className={`doc-tab-btn ${docTab === t.id ? 'active' : ''}`}
              onClick={() => {
                setDocTab(t.id);
                setShowAllDocs(false);
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {visibleDocs.length === 0 ? (
          <p style={{ fontSize: 13, color: 'var(--muted)', margin: '12px 0 0' }}>
            No documents indexed in this category yet.
          </p>
        ) : (
          <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>
            {visibleDocs.map((d, idx) => (
              <div key={idx} className="doc-row">
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>{d.title || 'Exchange Filing'}</div>
                  <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                    {String(d.published_at || d.date || '').slice(0, 10)}
                    {d.doc_type ? ` · ${d.doc_type}` : ''}
                  </div>
                </div>
                {d.url ? (
                  <a
                    href={d.url}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-chip"
                    style={{ textDecoration: 'none' }}
                  >
                    Open Source ↗
                  </a>
                ) : (
                  <span style={{ fontSize: 11, color: 'var(--muted)' }}>Indexed</span>
                )}
              </div>
            ))}
          </div>
        )}

        {activeDocs.length > 6 && (
          <div style={{ textAlign: 'center', marginTop: 12 }}>
            <button type="button" className="btn-chip" onClick={() => setShowAllDocs((v) => !v)}>
              {showAllDocs ? 'Show fewer' : `Show ${activeDocs.length - 6} more`}
            </button>
          </div>
        )}
      </Card>

      {/* FAQs */}
      <Card>
        <h2 className="serif-title" style={{ margin: 0, fontSize: 20, marginBottom: 12 }}>
          Frequently Asked Questions about {symbol}
        </h2>
        <div style={{ display: 'grid', gap: 8 }}>
          {faqs.map((item) => (
            <details key={item.q} className="faq-item">
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </Card>

      {/* Company Information */}
      <Card>
        <h2 className="serif-title" style={{ margin: 0, fontSize: 20, marginBottom: 10 }}>
          Company Information
        </h2>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 0, lineHeight: 1.6 }}>
          {company.about || `${company.name} is listed on Indian equity exchanges under ${symbol}.`}
        </p>
        <div className="grid-3" style={{ marginTop: 12 }}>
          <div>
            <div className="fund-label">Website</div>
            <div style={{ fontSize: 13 }}>
              {company.website ? (
                <a href={company.website} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>
                  {company.website.replace(/^https?:\/\//, '')}
                </a>
              ) : (
                '—'
              )}
            </div>
          </div>
          <div>
            <div className="fund-label">Face Value</div>
            <div className="mono num" style={{ fontSize: 13 }}>
              {company.face_value ? `₹${formatNumber(company.face_value, grouping, 2)}` : '—'}
            </div>
          </div>
          <div>
            <div className="fund-label">Shares Outstanding</div>
            <div className="mono num" style={{ fontSize: 13 }}>
              {company.shares_outstanding ? `${formatNumber(company.shares_outstanding, grouping, 2)} Cr` : '—'}
            </div>
          </div>
        </div>
      </Card>

      {/* Explore More */}
      <Card>
        <strong style={{ fontSize: 15, display: 'block', marginBottom: 10 }}>Explore More</strong>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link href={`/companies?sector=${encodeURIComponent(company.sector || '')}`} className="btn-chip" style={{ textDecoration: 'none' }}>
            More {company.sector || 'Sector'} stocks →
          </Link>
          <Link href="/screens" className="btn-chip" style={{ textDecoration: 'none' }}>
            Formula Screener
          </Link>
          <Link href={`/compare?symbols=${encodeURIComponent(symbol)}`} className="btn-chip" style={{ textDecoration: 'none' }}>
            Peer Compare Basket
          </Link>
          <Link href="/markets" className="btn-chip" style={{ textDecoration: 'none' }}>
            NSE/BSE Disclosures Feed
          </Link>
          <Link href="/methodology" className="btn-chip" style={{ textDecoration: 'none' }}>
            Calculation Methodology
          </Link>
        </div>
      </Card>
    </>
  );
}
