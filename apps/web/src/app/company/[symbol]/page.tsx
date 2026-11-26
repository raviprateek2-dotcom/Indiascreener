'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAppSettings } from '@/components/Providers';
import { formatCurrencyCr, formatNumber } from '@/lib/format';
import { Card, DataTable, EmptyState, ErrorState, MetricTile, recordRecentCompany, Skeleton, Tag } from '@/components/Primitives';
import { LightweightPriceChart } from '@/components/LightweightPriceChart';

export default function CompanyPage() {
  const params = useParams<{ symbol: string }>();
  const symbol = decodeURIComponent(params.symbol || 'TCS').toUpperCase();
  const { grouping } = useAppSettings();
  const [reporting, setReporting] = useState<'consolidated' | 'standalone'>('consolidated');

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
  } = q.data;
  const source = company.data_source || 'NSE_BHAVCOPY';
  const asOf = company.as_of ? String(company.as_of).slice(0, 10) : 'EOD';

  const lastTwo = priceHistory.slice(-2);
  const deltaPct =
    lastTwo.length === 2 && Number(lastTwo[0]!.close) > 0
      ? ((Number(lastTwo[1]!.close) - Number(lastTwo[0]!.close)) / Number(lastTwo[0]!.close)) * 100
      : null;

  return (
    <div>
      <nav className="subnav" aria-label="Company sections">
        <div className="subnav-inner">
          <strong className="mono">{company.symbol}</strong>
          <a href="#overview">Overview</a>
          <a href="#financials">Financials</a>
          <a href="#forensics">Forensics</a>
          <a href="#peers">Peers</a>
          <a href="#ownership">Ownership</a>
          <a href="#filings">Filings</a>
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
            <div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
                <Tag>{company.sector}</Tag>
                <span className="mono" style={{ fontSize: 12, color: 'var(--muted)' }}>
                  ISIN: {company.isin || '—'} · NSE: {company.nse_symbol || '—'} · BSE: {company.bse_code || '—'}
                </span>
              </div>
              <h1 className="serif-title" style={{ margin: 0, fontSize: 32 }}>{company.name}</h1>
            </div>
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>Source: {source} · As of {asOf}</div>
          </div>

          <div className="grid-auto" style={{ marginBottom: 20 }}>
            <MetricTile label="Current Price" value={`₹ ${formatNumber(company.current_price, grouping)}`} delta={deltaPct} source={source} asOf={asOf} />
            <MetricTile label="Market Cap" value={formatCurrencyCr(company.market_cap, grouping)} source={source} asOf={asOf} />
            <MetricTile label="Stock P/E" value={ttmRatios.pe_ratio ? `${Number(ttmRatios.pe_ratio).toFixed(2)}` : '—'} source="NSE_XBRL" asOf={asOf} />
            <MetricTile label="ROCE / ROE" value={`${ttmRatios.roce ?? '—'}% / ${ttmRatios.roe ?? '—'}%`} source="NSE_XBRL" asOf={asOf} />
          </div>

          <LightweightPriceChart symbol={company.symbol} priceHistory={priceHistory} source={source} asOf={asOf} />
        </section>

        <section id="forensics" className="section-gap">
          <h2 className="serif-title" style={{ fontSize: 24, marginBottom: 12 }}>Forensic Scorecard &amp; Reverse DCF</h2>
          <div className="grid-auto">
            <MetricTile label="Altman Z-Score" value={String(forensicScorecard?.altmanZScore ?? '—')} source="Decimal.js" asOf={asOf} />
            <MetricTile label="Beneish M-Score" value={String(forensicScorecard?.beneishMScore ?? '—')} source="Decimal.js" asOf={asOf} />
            <MetricTile label="Piotroski F-Score" value={`${forensicScorecard?.piotroskiScore ?? '—'} / 9`} source="Decimal.js" asOf={asOf} />
            <MetricTile label="Reverse DCF Implied Growth" value={reverseDcf?.impliedGrowthPercent ? `${reverseDcf.impliedGrowthPercent}%` : '—'} source="Decimal.js" asOf={asOf} />
          </div>
        </section>

        <section id="financials" className="section-gap">
          <h2 className="serif-title" style={{ fontSize: 24, marginBottom: 12 }}>Quarterly &amp; Annual Financials (₹ Cr)</h2>
          {quarterlyStatements.length === 0 && annualStatements.length === 0 ? (
            <EmptyState title="No financial statements yet" message="Exchange XBRL filings have not been ingested for this security." />
          ) : (
            <DataTable
              data={[...quarterlyStatements.slice(-8)].reverse()}
              columns={[
                { header: 'Period', accessorKey: 'period_name' },
                { header: 'Sales', accessorKey: 'sales', cell: (i) => <span className="mono">{formatNumber(i.getValue() as number, grouping)}</span> },
                { header: 'Op. Profit', accessorKey: 'operating_profit', cell: (i) => <span className="mono">{formatNumber(i.getValue() as number, grouping)}</span> },
                { header: 'OPM %', accessorKey: 'opm_percent', cell: (i) => <span className="mono">{String(i.getValue() ?? '—')}%</span> },
                { header: 'Net Profit', accessorKey: 'net_profit', cell: (i) => <span className="mono">{formatNumber(i.getValue() as number, grouping)}</span> },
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
              data={peers}
              columns={[
                {
                  header: 'Company',
                  accessorKey: 'symbol',
                  cell: (i) => <Link href={`/company/${String(i.getValue())}`} className="mono" style={{ fontWeight: 700 }}>{String(i.getValue())}</Link>,
                },
                { header: 'Price ₹', accessorKey: 'current_price', cell: (i) => <span className="mono">{formatNumber(i.getValue() as number, grouping)}</span> },
                { header: 'Mkt Cap Cr', accessorKey: 'market_cap', cell: (i) => <span className="mono">{formatNumber(i.getValue() as number, grouping)}</span> },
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
