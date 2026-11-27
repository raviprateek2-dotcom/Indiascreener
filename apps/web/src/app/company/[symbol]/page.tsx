'use client';

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAppSettings } from '@/components/Providers';
import { formatCurrencyCr, formatNumber } from '@/lib/format';
import { Card, DataTable, EmptyState, ErrorState, MetricTile, recordRecentCompany, Skeleton, Tag } from '@/components/Primitives';
import { CompanyBrandBadge, OperatingMarginAndDupont, ReverseDcfInteractive } from '@/components/CompanyCharts';

const LightweightPriceChart = dynamic(
  () => import('@/components/LightweightPriceChart').then((m) => m.LightweightPriceChart),
  { ssr: false, loading: () => <Skeleton height={360} /> }
);

export default function CompanyPage() {
  const params = useParams<{ symbol: string }>();
  const symbol = decodeURIComponent(params.symbol || 'TCS').toUpperCase();
  const { grouping } = useAppSettings();
  const [reporting, setReporting] = useState<'consolidated' | 'standalone'>('consolidated');
  const [companyAccent, setCompanyAccent] = useState<string>('#0F766E');
  const [activeSection, setActiveSection] = useState<string>('overview');
  const [stmtFreq, setStmtFreq] = useState<'quarterly' | 'annual'>('quarterly');
  const [showYoy, setShowYoy] = useState(false);

  const q = useQuery({
    queryKey: ['company', symbol, reporting],
    queryFn: () => api.getCompany(symbol, reporting),
  });

  useEffect(() => {
    if (q.data?.company) {
      recordRecentCompany({
        symbol: q.data.company.symbol,
        name: q.data.company.name,
        current_price: q.data.company.current_price,
      });
    }
  }, [q.data?.company]);

  useEffect(() => {
    const ids = ['overview', 'forensics', 'financials', 'peers', 'ownership', 'filings'];
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActiveSection(entry.target.id);
        }
      },
      { rootMargin: '-25% 0px -60% 0px' }
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, [q.data]);

  const peersList = q.data?.peers || [];
  const peerMedians = useMemo(() => {
    const median = (vals: number[]) => {
      if (vals.length === 0) return null;
      const sorted = [...vals].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
    };
    const pes = peersList.map((p) => Number(p.pe_ratio)).filter((n) => Number.isFinite(n) && n > 0);
    const roces = peersList.map((p) => Number(p.roce)).filter((n) => Number.isFinite(n));
    const mcaps = peersList.map((p) => Number(p.market_cap)).filter((n) => Number.isFinite(n) && n > 0);
    return {
      symbol: 'SECTOR MEDIAN',
      current_price: null,
      market_cap: median(mcaps),
      pe_ratio: median(pes) !== null ? median(pes)!.toFixed(1) : '—',
      roce: median(roces) !== null ? median(roces)!.toFixed(1) : '—',
    };
  }, [peersList]);

  if (q.isLoading) {
    return (
      <div className="container" style={{ paddingTop: 32 }}>
        <Skeleton height={80} />
        <div className="section-gap"><Skeleton height={320} /></div>
      </div>
    );
  }

  if (q.isError || !q.data) {
    return (
      <div className="container" style={{ paddingTop: 32 }}>
        <ErrorState
          title={`Unable to load ${symbol}`}
          message={q.error instanceof Error ? q.error.message : 'Company data unavailable.'}
          onRetry={() => q.refetch()}
        />
      </div>
    );
  }

  const {
    company,
    ttmRatios = {},
    annualStatements = [],
    quarterlyStatements = [],
    shareholding = [],
    documents = [],
    peers = [],
    priceHistory = [],
    forensicScorecard,
    reverseDcf,
    coverageStatus,
    coverageReason,
  } = q.data;
  const source = company.data_source || 'NSE_BHAVCOPY';
  const asOf = company.as_of ? String(company.as_of).slice(0, 10) : 'EOD';

  const lastTwo = priceHistory.slice(-2);
  const deltaPct =
    lastTwo.length === 2 && Number(lastTwo[0]!.close) > 0
      ? ((Number(lastTwo[1]!.close) - Number(lastTwo[0]!.close)) / Number(lastTwo[0]!.close)) * 100
      : null;

  const activeStmts = (stmtFreq === 'quarterly' ? quarterlyStatements : annualStatements).slice(-10);
  const stmtRows = [...activeStmts].reverse().map((row, idx, arr) => {
    const prevIdx = stmtFreq === 'quarterly' ? idx + 4 : idx + 1;
    const prev = arr[prevIdx];
    const salesNum = Number(row.sales ?? 0);
    const prevSales = prev ? Number(prev.sales ?? 0) : 0;
    const salesYoy = prev && prevSales > 0 ? ((salesNum - prevSales) / prevSales) * 100 : null;
    const npNum = Number(row.net_profit ?? 0);
    const prevNp = prev ? Number(prev.net_profit ?? 0) : 0;
    const npYoy = prev && prevNp !== 0 ? ((npNum - prevNp) / Math.abs(prevNp)) * 100 : null;
    return { ...row, salesYoy, npYoy };
  });

  return (
    <div style={{ '--company-accent': companyAccent } as React.CSSProperties}>
      <nav className="subnav" aria-label="Company sections" style={{ borderBottomColor: companyAccent }}>
        <div className="subnav-inner">
          <strong className="mono" style={{ color: companyAccent }}>{company.symbol}</strong>
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'financials', label: 'Financials' },
            { id: 'forensics', label: 'Forensics' },
            { id: 'peers', label: 'Peers' },
            { id: 'ownership', label: 'Ownership' },
            { id: 'filings', label: 'Filings' },
          ].map((sec) => (
            <a key={sec.id} href={`#${sec.id}`} className={activeSection === sec.id ? 'active' : ''}>
              {sec.label}
            </a>
          ))}
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
            <button
              type="button"
              className={`btn btn-sm ${reporting === 'consolidated' ? 'btn-primary' : ''}`}
              onClick={() => setReporting('consolidated')}
            >
              Consolidated
            </button>
            <button
              type="button"
              className={`btn btn-sm ${reporting === 'standalone' ? 'btn-primary' : ''}`}
              onClick={() => setReporting('standalone')}
            >
              Standalone
            </button>
          </div>
        </div>
      </nav>

      <div className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
        <section id="overview" className="section-gap">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <CompanyBrandBadge symbol={company.symbol} name={company.name} onAccentChange={setCompanyAccent} />
              <div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6, flexWrap: 'wrap' }}>
                  <Tag>{company.sector}</Tag>
                  <Tag>{coverageStatus || (quarterlyStatements.length > 0 || annualStatements.length > 0 ? 'Verified' : 'Limited data')}</Tag>
                  <Tag>{quarterlyStatements.length}Q · {annualStatements.length}Y XBRL</Tag>
                  <Tag>Split/Bonus Adjusted</Tag>
                  <span className="mono" style={{ fontSize: 12, color: 'var(--muted)' }}>
                    ISIN: {company.isin || '—'} · NSE: {company.nse_symbol || '—'} · BSE: {company.bse_code || '—'}
                  </span>
                </div>
                <h1 className="serif-title" style={{ margin: 0, fontSize: 32 }}>{company.name}</h1>
                {coverageReason && (
                  <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
                    Coverage: {coverageReason} · <Link href="/status">Inspect /status</Link>
                  </div>
                )}
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>Source: {source} · As of {asOf}</div>
              <a
                href={`mailto:grievance@indiscreener.in?subject=${encodeURIComponent(`Data Issue: ${company.symbol} (${asOf})`)}&body=${encodeURIComponent(`Page: /company/${company.symbol}\nObserved Price: ${company.current_price}\nAs of: ${asOf}\nIssue: `)}`}
                className="utility-link"
              >
                Report a data issue
              </a>
            </div>
          </div>

          <div className="grid-auto" style={{ marginBottom: 20 }}>
            <MetricTile label="Current Price" value={`₹ ${formatNumber(company.current_price, grouping)}`} delta={deltaPct} source={source} asOf={asOf} />
            <MetricTile label="52W High / Low" value={`₹ ${formatNumber(company.high_52w, grouping)} / ₹ ${formatNumber(company.low_52w, grouping)}`} source={source} asOf={asOf} />
            <MetricTile label="Market Cap" value={formatCurrencyCr(company.market_cap, grouping)} source={source} asOf={asOf} />
            <MetricTile label="Stock P/E" value={ttmRatios.pe_ratio ? `${Number(ttmRatios.pe_ratio).toFixed(2)}` : '—'} source="NSE_XBRL" asOf={asOf} />
            <MetricTile label="ROCE / ROE" value={`${ttmRatios.roce ?? '—'}% / ${ttmRatios.roe ?? '—'}%`} source="NSE_XBRL" asOf={asOf} />
          </div>

          <LightweightPriceChart symbol={company.symbol} priceHistory={priceHistory} source={source} asOf={asOf} />
        </section>

        <section id="forensics" className="section-gap">
          <h2 className="serif-title" style={{ fontSize: 24, marginBottom: 12 }}>Forensic Scorecard &amp; Reverse DCF</h2>
          <div className="grid-auto">
            <MetricTile
              label="Altman Z-Score"
              value={
                forensicScorecard?.altmanZStatus === 'NOT_APPLICABLE_FINANCIAL_SECTOR'
                  ? 'N/A (Financial Sector)'
                  : String(forensicScorecard?.altmanZScore ?? 'Not available')
              }
              source="Decimal.js"
              asOf={asOf}
            />
            <MetricTile label="Beneish M-Score" value={String(forensicScorecard?.beneishMScore ?? 'Not available')} source="Decimal.js" asOf={asOf} />
            <MetricTile
              label="Piotroski F-Score"
              value={forensicScorecard?.piotroskiScore != null ? `${forensicScorecard.piotroskiScore} / 9` : 'Not available'}
              source="Decimal.js"
              asOf={asOf}
            />
            <MetricTile
              label="Reverse DCF Implied Growth"
              value={reverseDcf?.implied5YrCagrPercent != null ? `${reverseDcf.implied5YrCagrPercent}%` : reverseDcf?.impliedGrowthPercent ? `${reverseDcf.impliedGrowthPercent}%` : 'Not available'}
              source="Decimal.js"
              asOf={asOf}
            />
          </div>
          <ReverseDcfInteractive
            symbol={company.symbol}
            marketCapCr={Number(company.market_cap || 0)}
            baseImpliedGrowth={typeof reverseDcf?.impliedGrowthPercent === 'number' ? reverseDcf.impliedGrowthPercent : null}
            source="Decimal.js"
            asOf={asOf}
          />
          <OperatingMarginAndDupont
            symbol={company.symbol}
            annualStatements={annualStatements as Array<Record<string, unknown>>}
            roe={ttmRatios.roe}
            asOf={asOf}
          />
        </section>

        <section id="financials" className="section-gap">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
            <h2 className="serif-title" style={{ fontSize: 24, margin: 0 }}>Financial Statements (₹ Cr)</h2>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className={`btn btn-sm ${stmtFreq === 'quarterly' ? 'btn-primary' : ''}`} onClick={() => setStmtFreq('quarterly')}>
                Quarterly
              </button>
              <button type="button" className={`btn btn-sm ${stmtFreq === 'annual' ? 'btn-primary' : ''}`} onClick={() => setStmtFreq('annual')}>
                Annual
              </button>
              <button type="button" className={`btn btn-sm ${showYoy ? 'btn-primary' : ''}`} onClick={() => setShowYoy((v) => !v)}>
                {showYoy ? 'Showing YoY %' : 'Show YoY %'}
              </button>
            </div>
          </div>
          {stmtRows.length === 0 ? (
            <EmptyState title="No financial statements yet" message="Exchange XBRL filings have not been ingested for this security." />
          ) : (
            <DataTable
              data={stmtRows}
              columns={[
                { header: 'Period', accessorKey: 'period_name' },
                {
                  header: showYoy ? 'Sales (YoY %)' : 'Sales',
                  accessorKey: 'sales',
                  cell: (i) => {
                    const row = i.row.original as { salesYoy?: number | null };
                    return (
                      <span className="mono">
                        {formatNumber(i.getValue() as number, grouping)}
                        {showYoy && row.salesYoy !== null && row.salesYoy !== undefined && (
                          <span className={row.salesYoy >= 0 ? 'val-pos' : 'val-neg'} style={{ marginLeft: 6, fontSize: 11 }}>
                            ({row.salesYoy >= 0 ? '▲' : '▼'}{Math.abs(row.salesYoy).toFixed(1)}%)
                          </span>
                        )}
                      </span>
                    );
                  },
                },
                { header: 'Op. Profit', accessorKey: 'operating_profit', cell: (i) => <span className="mono">{formatNumber(i.getValue() as number, grouping)}</span> },
                { header: 'OPM %', accessorKey: 'opm_percent', cell: (i) => <span className="mono">{String(i.getValue() ?? '—')}%</span> },
                {
                  header: showYoy ? 'Net Profit (YoY %)' : 'Net Profit',
                  accessorKey: 'net_profit',
                  cell: (i) => {
                    const row = i.row.original as { npYoy?: number | null };
                    return (
                      <span className="mono">
                        {formatNumber(i.getValue() as number, grouping)}
                        {showYoy && row.npYoy !== null && row.npYoy !== undefined && (
                          <span className={row.npYoy >= 0 ? 'val-pos' : 'val-neg'} style={{ marginLeft: 6, fontSize: 11 }}>
                            ({row.npYoy >= 0 ? '▲' : '▼'}{Math.abs(row.npYoy).toFixed(1)}%)
                          </span>
                        )}
                      </span>
                    );
                  },
                },
                { header: 'EPS ₹', accessorKey: 'eps', cell: (i) => <span className="mono">{String(i.getValue() ?? '—')}</span> },
              ]}
            />
          )}
        </section>

        <section id="peers" className="section-gap">
          <h2 className="serif-title" style={{ fontSize: 24, marginBottom: 12 }}>Sector Peers</h2>
          {peers.length === 0 ? (
            <EmptyState title="No peer data" message="No peer equities matched in this sector." />
          ) : (
            <DataTable
              data={[peerMedians, ...peers]}
              columns={[
                {
                  header: 'Company',
                  accessorKey: 'symbol',
                  cell: (i) => {
                    const sym = String(i.getValue());
                    if (sym === 'SECTOR MEDIAN') return <Tag>Sector Median</Tag>;
                    return <Link href={`/company/${sym}`} className="mono" style={{ fontWeight: 700 }}>{sym}</Link>;
                  },
                },
                { header: 'Price ₹', accessorKey: 'current_price', cell: (i) => <span className="mono">{i.getValue() != null ? formatNumber(i.getValue() as number, grouping) : '—'}</span> },
                { header: 'Mkt Cap Cr', accessorKey: 'market_cap', cell: (i) => <span className="mono">{i.getValue() != null ? formatNumber(i.getValue() as number, grouping) : '—'}</span> },
                { header: 'P/E', accessorKey: 'pe_ratio', cell: (i) => <span className="mono">{String(i.getValue() ?? '—')}</span> },
                { header: 'ROCE %', accessorKey: 'roce', cell: (i) => <span className="mono">{String(i.getValue() ?? '—')}</span> },
              ]}
            />
          )}
        </section>

        <section id="ownership" className="section-gap">
          <h2 className="serif-title" style={{ fontSize: 24, marginBottom: 12 }}>Shareholding Pattern</h2>
          {shareholding.length === 0 ? (
            <EmptyState title="No shareholding records" message="NSE shareholding master had no matching quarterly filing." />
          ) : (
            <DataTable
              data={[...shareholding].reverse()}
              columns={[
                { header: 'Quarter', accessorKey: 'quarter_name' },
                { header: 'Promoter %', accessorKey: 'promoter_holding', cell: (i) => <span className="mono">{String(i.getValue() ?? '—')}%</span> },
                { header: 'Public %', accessorKey: 'public_holding', cell: (i) => <span className="mono">{String(i.getValue() ?? '—')}%</span> },
              ]}
            />
          )}
        </section>

        <section id="filings" className="section-gap">
          <h2 className="serif-title" style={{ fontSize: 24, marginBottom: 12 }}>Exchange Filings &amp; Announcements</h2>
          {documents.length === 0 ? (
            <EmptyState title="No filings indexed" message="Recent exchange filings will appear after the next EOD sync." />
          ) : (
            <Card>
              {documents.slice(0, 10).map((d, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                  <span><Tag>{String(d.category || 'FILING')}</Tag> {String(d.title || '')}</span>
                  <span className="mono" style={{ fontSize: 12, color: 'var(--muted)' }}>{String(d.date || '').slice(0, 10)}</span>
                </div>
              ))}
            </Card>
          )}
        </section>
      </div>
    </div>
  );
}
