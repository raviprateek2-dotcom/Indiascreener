'use client';

import { useId, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useAppSettings } from '@/components/Providers';
import { Card, ErrorState, Skeleton, Tag } from '@/components/Primitives';
import { formatCurrencyCr, formatNumber, formatPercent, formatSignedDelta } from '@/lib/format';
import { fetchMarketData, type Derivatives, type Fund, type Ipo, type MarketContext } from '@/lib/marketViews';
import styles from './Markets.module.css';

type Row = { key: string; cells: ReactNode[] };
const missing = '—';

export function MarketTable({ title, detail, columns, rows, chart, empty = 'No observations are available.' }: {
  title: string;
  detail?: ReactNode;
  columns: string[];
  rows: Row[];
  chart?: { label: string; points: Array<{ x: string; y: number }>; color?: string };
  empty?: string;
}) {
  const titleId = useId();
  const chartPts = chart && chart.points.length >= 2 ? chart.points : null;
  const chartSvg = chartPts ? (() => {
    const vals = chartPts.map(p => p.y);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const span = max - min || 1;
    const w = 360;
    const h = 76;
    const padX = 8;
    const padY = 8;
    const pts = chartPts.map((p, i) => {
      const x = padX + (i / (chartPts.length - 1)) * (w - padX * 2);
      const y = h - padY - ((p.y - min) / span) * (h - padY * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
    return (
      <div style={{ marginBottom: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--muted)', marginBottom: 4 }}>
          <span>{chart!.label}</span>
          <span className="mono">{chartPts[0]!.x} → {chartPts[chartPts.length - 1]!.x}</span>
        </div>
        <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 68, display: 'block' }} role="img" aria-label={chart!.label}>
          <polyline fill="none" stroke={chart!.color || 'var(--accent)'} strokeWidth="2" points={pts} />
        </svg>
      </div>
    );
  })() : null;

  return (
    <Card className={styles.dataset}>
      <h2 id={titleId}>{title}</h2>
      {detail && <p className={styles.detail}>{detail}</p>}
      {chartSvg}
      {rows.length ? (
        <div className={styles.tableWrap} role="region" aria-labelledby={titleId} tabIndex={0}>
          <table className={styles.table} aria-labelledby={titleId}>
            <thead><tr>{columns.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead>
            <tbody>
              {rows.map(({ key, cells }) => (
                <tr key={key}>
                  <th scope="row">{cells[0]}</th>
                  {cells.slice(1).map((cell, index) => <td key={index}>{cell}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className={styles.empty}>{empty}</p>}
    </Card>
  );
}

function DatasetState({ title, error, retry }: { title: string; error: Error | null; retry: () => void }) {
  return (
    <Card className={styles.dataset}>
      <h2>{title}</h2>
      {error
        ? <ErrorState title="Data temporarily unavailable" message={error.message} onRetry={retry} />
        : <div role="status"><span className="sr-only">Loading {title}</span><Skeleton height={120} /></div>}
    </Card>
  );
}

function StockLink({ symbol }: { symbol: string }) {
  return <Link href={'/company/' + encodeURIComponent(symbol)}>{symbol}</Link>;
}

function ObservationTime({ date }: { date: string }) {
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime())
    ? date
    : <time dateTime={parsed.toISOString()}>{new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short',
      }).format(parsed)} IST</time>;
}

function useMarketContext(index: 'NIFTY 50' | 'NIFTY BANK' = 'NIFTY 50', date = '') {
  const params = new URLSearchParams({ index });
  if (date) params.set('asOf', date);
  return useQuery({
    queryKey: ['markets-context', index, date],
    queryFn: ({ signal }) => fetchMarketData<MarketContext>('context?' + params.toString(), signal),
  });
}

export function MarketFlows() {
  const { grouping } = useAppSettings();
  const query = useMarketContext();
  if (!query.data) return <DatasetState title="Institutional flows" error={query.error} retry={() => void query.refetch()} />;
  const { institutionalFlows, sectorFpiFlows } = query.data;
  return (
    <>
      <div className={styles.metrics}>
        {institutionalFlows.aggregates30d.map(row => (
          <Card className={styles.metric} key={row.category}>
            <span>{row.category} net flow</span>
            <strong>{formatCurrencyCr(row.signed_sum_cr, grouping)}</strong>
            <small>{row.days} reported sessions through {row.latest_date} · {row.source}</small>
          </Card>
        ))}
      </div>
      <MarketTable
        title="Daily FII / DII flows"
        detail="Net flow in ₹ crore for the dates available in this dataset."
        chart={{
          label: 'FII daily net flow trend (₹ Cr)',
          points: [...institutionalFlows.daily]
            .filter(r => r.category === 'FII' && Number.isFinite(Number(r.net_flow_cr)))
            .reverse()
            .map(r => ({ x: r.flow_date, y: Number(r.net_flow_cr) })),
          color: '#0072B2',
        }}
        columns={['Session', 'Category', 'Net flow (₹ Cr)', 'Source']}
        rows={institutionalFlows.daily.map(row => ({
          key: row.flow_date + '/' + row.category,
          cells: [row.flow_date, row.category, formatNumber(row.net_flow_cr, grouping), row.source],
        }))}
      />
      <MarketTable
        title="Sector FPI flows"
        detail={sectorFpiFlows[0]?.definition_note || 'Net flow and assets under custody for the latest available reporting period.'}
        columns={['Sector', 'Period end', 'Net flow', 'Assets under custody', 'Unit', 'Source']}
        rows={sectorFpiFlows.map(row => ({
          key: row.sector_name,
          cells: [row.sector_name, row.period_end, formatNumber(row.net_flow_cr, grouping), formatNumber(row.auc_cr, grouping), row.unit, row.source],
        }))}
      />
    </>
  );
}

export function MarketIndices() {
  const { grouping } = useAppSettings();
  const [index, setIndex] = useState<'NIFTY 50' | 'NIFTY BANK'>('NIFTY 50');
  const [date, setDate] = useState('');
  const query = useMarketContext(index, date);
  const data = query.data;
  const knownDates = data?.indexConstituents.isHistorical ? data.indexConstituents.asOfDate : null;
  return (
    <>
      <Card className={styles.controls}>
        <label>Index
          <select value={index} onChange={event => setIndex(event.currentTarget.value === 'NIFTY BANK' ? 'NIFTY BANK' : 'NIFTY 50')}>
            <option>NIFTY 50</option><option>NIFTY BANK</option>
          </select>
        </label>
        <label>Membership date
          <input type="date" value={date} onChange={event => setDate(event.currentTarget.value)} />
        </label>
        {date && <button type="button" className="btn btn-sm" onClick={() => setDate('')}>Show current members</button>}
      </Card>
      {!data ? <DatasetState title="Indices & volatility" error={query.error} retry={() => void query.refetch()} /> : (
        <>
          <div className={styles.twoColumns}>
            <MarketTable
              title={index + ' valuation history'}
              detail={data.indexValuations.history.length + ' reported observations'}
              chart={{
                label: index + ' P/E trend',
                points: [...data.indexValuations.history]
                  .filter(r => r.pe_ratio != null && Number.isFinite(Number(r.pe_ratio)))
                  .reverse()
                  .map(r => ({ x: r.obs_date, y: Number(r.pe_ratio) })),
                color: '#0072B2',
              }}
              columns={['Date', 'P/E', 'P/B', 'Yield', 'Source']}
              rows={data.indexValuations.history.map(row => ({
                key: row.obs_date,
                cells: [row.obs_date, formatNumber(row.pe_ratio, grouping), formatNumber(row.pb_ratio, grouping), formatPercent(row.dividend_yield), row.source],
              }))}
            />
            <MarketTable
              title="India VIX history"
              detail={data.indiaVix.history.length + ' reported observations'}
              chart={{
                label: 'India VIX close trend',
                points: [...data.indiaVix.history]
                  .filter(r => Number.isFinite(Number(r.close_value)))
                  .reverse()
                  .map(r => ({ x: r.obs_date, y: Number(r.close_value) })),
                color: '#D55E00',
              }}
              columns={['Date', 'Close', 'Change', 'Cadence', 'Source']}
              rows={data.indiaVix.history.map(row => ({
                key: row.obs_date,
                cells: [row.obs_date, formatNumber(row.close_value, grouping), formatSignedDelta(row.change_pct).text, row.cadence, row.source],
              }))}
            />
          </div>
          <Card className={styles.dataset}>
            <h2>{index} constituent heatmap</h2>
            <p className={styles.detail}>
              {knownDates ? 'Membership as of ' + knownDates : 'Current membership'} · {data.indexConstituents.constituents.length} displayed
              {data.indexConstituents.archiveComplete ? '' : ' · Partial archive'}
            </p>
            {knownDates && <p className={styles.detail}>The date selects index membership. Returns use each tile’s separate price date.</p>}
            {data.indexConstituents.constituents.length > 0 ? (
              <ul className={styles.heatmap}>
                {data.indexConstituents.constituents.map(tile => {
                  const move = formatSignedDelta(tile.return_1d_pct);
                  return (
                    <li key={tile.symbol} data-tone={move.tone}>
                      <StockLink symbol={tile.symbol} />
                      <strong>{move.text}</strong>
                      <small>{tile.price_as_of ? 'Price as of ' + tile.price_as_of.slice(0, 10) : 'Price date unavailable'}</small>
                      <small>{tile.exchange} · Weight {formatPercent(tile.weight_pct)} · {tile.source}</small>
                    </li>
                  );
                })}
              </ul>
            ) : <p className={styles.empty}>No constituent records are available for this selection.</p>}
          </Card>
        </>
      )}
    </>
  );
}

export function MarketPrimary() {
  const { grouping } = useAppSettings();
  const [mfQuery, setMfQuery] = useState('');
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const ipos = useQuery({ queryKey: ['markets-ipos'], queryFn: ({ signal }) => fetchMarketData<{ ipos: Ipo[] }>('ipos', signal) });
  const funds = useQuery({
    queryKey: ['markets-funds', mfQuery],
    queryFn: ({ signal }) => fetchMarketData<{ schemes: Fund[] }>('mutual-funds' + (mfQuery.trim() ? `?q=${encodeURIComponent(mfQuery.trim())}` : ''), signal),
  });
  const multiple = (value: string | null) => value == null ? missing : formatNumber(value, grouping) + '×';
  const selectedFunds = (funds.data?.schemes || []).filter(s => selectedCodes.includes(s.scheme_code));
  const toggleFund = (code: string) => {
    setSelectedCodes(prev => prev.includes(code) ? prev.filter(c => c !== code) : [...prev.slice(-1), code]);
  };

  return (
    <>
      {!ipos.data ? <DatasetState title="IPO tracker" error={ipos.error} retry={() => void ipos.refetch()} /> : (
        <MarketTable
          title="IPO tracker"
          detail={ipos.data.ipos.length + ' issues in the current dataset'}
          columns={['Company', 'Status', 'Opens', 'Closes', 'Lists', 'Price band (₹)', 'Issue (₹ Cr)', 'QIB', 'NII', 'Retail', 'Total', 'As of', 'Source']}
          rows={ipos.data.ipos.map(row => ({
            key: row.slug,
            cells: [
              row.symbol && row.status === 'LISTED' ? <Link href={'/company/' + encodeURIComponent(row.symbol)}>{row.company_name}</Link> : row.company_name,
              <Tag tone={row.status === 'OPEN' ? 'pos' : 'info'}>{row.status}</Tag>,
              row.open_date ?? missing, row.close_date ?? missing, row.listing_date ?? missing,
              row.price_band_low && row.price_band_high ? formatNumber(row.price_band_low, grouping) + '–' + formatNumber(row.price_band_high, grouping) : missing,
              formatNumber(row.issue_size_cr, grouping), multiple(row.qib_sub_x), multiple(row.nii_sub_x),
              multiple(row.retail_sub_x), multiple(row.total_sub_x), row.as_of.slice(0, 10), row.source,
            ],
          }))}
        />
      )}
      {!funds.data ? <DatasetState title="Mutual fund research" error={funds.error} retry={() => void funds.refetch()} /> : (
        <>
          <Card className={styles.controls}>
            <label>Search schemes
              <input
                type="search"
                placeholder="e.g. Parag Parikh, HDFC, Direct..."
                value={mfQuery}
                onChange={e => setMfQuery(e.currentTarget.value)}
              />
            </label>
            {selectedFunds.length === 2 && (
              <Link
                href={`/research?${new URLSearchParams({ mfCodes: selectedFunds.map(s => s.scheme_code).join(',') }).toString()}`}
                className="btn btn-primary btn-sm"
              >
                Ask AI to compare ({selectedFunds.map(s => s.scheme_code).join(' vs ')}) →
              </Link>
            )}
          </Card>
          {selectedFunds.length > 0 && (
            <MarketTable
              title="Mutual fund plan comparison"
              detail="Compare returns only where both plans have data for the same window. Missing metrics are labeled Unavailable."
              columns={['Scheme (AMFI Code)', 'Plan', 'NAV (₹)', 'NAV date', '1 year', '3 years', '5 years', 'Expense %', 'AUM (₹ Cr)']}
              rows={selectedFunds.map(row => ({
                key: row.scheme_code,
                cells: [
                  `${row.scheme_name} (${row.scheme_code})`,
                  `${row.plan_type} · ${row.option_type}`,
                  formatNumber(row.nav, grouping),
                  row.nav_date,
                  row.return_1y_pct ? formatPercent(row.return_1y_pct) : 'Unavailable',
                  row.return_3y_pct ? formatPercent(row.return_3y_pct) : 'Unavailable',
                  row.return_5y_pct ? formatPercent(row.return_5y_pct) : 'Unavailable',
                  row.expense_ratio_pct ? formatPercent(row.expense_ratio_pct) : 'Unavailable',
                  row.aum_cr ? formatNumber(row.aum_cr, grouping) : 'Unavailable',
                ],
              }))}
            />
          )}
          <MarketTable
            title="Mutual fund research"
            detail={funds.data.schemes.length + ' scheme plans in the current dataset · Select up to 2 plans to compare'}
            columns={['Compare', 'Scheme', 'Plan', 'Category', 'NAV (₹)', 'NAV date', '1 year', '3 years', 'Expense ratio', 'AUM (₹ Cr)', 'Source']}
            rows={funds.data.schemes.map(row => {
              const checked = selectedCodes.includes(row.scheme_code);
              return {
                key: row.scheme_code,
                cells: [
                  <button
                    key={row.scheme_code}
                    type="button"
                    className={`btn-chip ${checked ? 'active' : ''}`}
                    onClick={() => toggleFund(row.scheme_code)}
                  >
                    {checked ? 'Selected' : 'Select'}
                  </button>,
                  `${row.scheme_name} (${row.scheme_code})`,
                  `${row.plan_type} · ${row.option_type}`,
                  row.category,
                  formatNumber(row.nav, grouping),
                  row.nav_date,
                  row.return_1y_pct ? formatPercent(row.return_1y_pct) : 'Unavailable',
                  row.return_3y_pct ? formatPercent(row.return_3y_pct) : 'Unavailable',
                  row.expense_ratio_pct ? formatPercent(row.expense_ratio_pct) : 'Unavailable',
                  row.aum_cr ? formatNumber(row.aum_cr, grouping) : 'Unavailable',
                  row.source,
                ],
              };
            })}
          />
        </>
      )}
    </>
  );
}

export function MarketDerivatives() {
  const { grouping } = useAppSettings();
  const [index, setIndex] = useState('NIFTY');
  const [expiry, setExpiry] = useState('');
  const params = new URLSearchParams({ index });
  if (expiry) params.set('expiry', expiry);
  const query = useQuery({
    queryKey: ['markets-derivatives', index, expiry],
    queryFn: ({ signal }) => fetchMarketData<Derivatives>('derivatives?' + params.toString(), signal),
  });
  const data = query.data;
  return (
    <>
      <Card className={styles.controls}>
        <label>Options index
          <select value={index} onChange={event => setIndex(event.currentTarget.value)}>
            <option value="NIFTY">NIFTY</option><option value="BANKNIFTY">BANKNIFTY</option>
          </select>
        </label>
        <label>Option expiry
          <input type="date" value={expiry} onChange={event => setExpiry(event.currentTarget.value)} />
        </label>
        {expiry && <button type="button" className="btn btn-sm" onClick={() => setExpiry('')}>Use next available expiry</button>}
        {data && (
          <Link
            href={`/research?${new URLSearchParams({
              optionIndex: data.optionChain.indexSymbol,
              ...(data.optionChain.expiryDate ? { optionExpiry: data.optionChain.expiryDate } : {}),
              ...(data.optionChain.snapshotTime ? { optionSnap: data.optionChain.snapshotTime } : {}),
              ...(data.optionChain.source ? { optionSource: data.optionChain.source } : {}),
            }).toString()}`}
            className="btn btn-primary btn-sm"
          >
            Ask AI about this option chain →
          </Link>
        )}
      </Card>
      {!data ? <DatasetState title="Derivatives & commodities" error={query.error} retry={() => void query.refetch()} /> : (
        <>
          <MarketTable
            title={data.optionChain.indexSymbol + ' option chain'}
            detail={data.optionChain.contracts.length > 0 && <>
              {data.optionChain.contracts.length} contracts · Expiry {data.optionChain.expiryDate ?? missing}
              {data.optionChain.pcrOi != null && <> · Put/call open-interest ratio {data.optionChain.pcrOi}</>}
              {data.optionChain.snapshotTime && <> · <ObservationTime date={data.optionChain.snapshotTime} /></>}
              {data.optionChain.source && <> · {data.optionChain.source}</>}
            </>}
            empty={expiry
              ? "No option-chain snapshot is available for this index and expiry."
              : "No option-chain snapshot is available for an upcoming expiry on this index."}
            columns={['Strike', 'Type', 'Last price', 'Open interest', 'IV', 'Delta', 'Gamma', 'Theta', 'Vega']}
            rows={data.optionChain.contracts.map(row => ({
              key: row.strike_price + '/' + row.option_type,
              cells: [
                formatNumber(row.strike_price, grouping), row.option_type, formatNumber(row.ltp, grouping),
                formatNumber(row.open_interest, grouping, 0), formatPercent(row.implied_vol_pct),
                formatNumber(row.delta, grouping, 4), formatNumber(row.gamma, grouping, 6),
                formatNumber(row.theta, grouping, 4), formatNumber(row.vega, grouping, 4),
              ],
            }))}
          />
          <MarketTable title="F&O ban list" columns={['Symbol', 'Status', 'MWPL used', 'Exchange date', 'Source']}
            rows={data.fnoBanList.map(row => ({
              key: row.symbol, cells: [<StockLink symbol={row.symbol} />, row.status, formatPercent(row.mwpl_pct), row.exchange_date, row.source],
            }))} />
          <MarketTable title="Margin trading facility" columns={['Symbol', 'Exchange', 'Eligible', 'Haircut', 'Effective date', 'Source']}
            rows={data.mtfEligibility.map(row => ({
              key: row.symbol + '/' + row.exchange,
              cells: [<StockLink symbol={row.symbol} />, row.exchange, row.eligible ? 'Yes' : 'No', formatPercent(row.haircut_pct), row.effective_date, row.source],
            }))} />
          <MarketTable title="Securities lending & borrowing" columns={['Instrument', 'Venue', 'Tenor', 'Lending fee', 'Volume', 'Units', 'Observation date', 'Source']}
            rows={data.slbData.map(row => ({
              key: row.instrument + '/' + row.venue + '/' + row.tenor,
              cells: [row.instrument, row.venue, row.tenor, formatPercent(row.lending_fee_pct), formatNumber(row.volume_shares, grouping, 0), row.units, row.obs_date, row.source],
            }))} />
          <MarketTable title="Commodities" columns={['Contract', 'Exchange', 'Expiry', 'Last price', 'Unit', 'Open interest', 'Observed', 'Source']}
            rows={data.commodities.map(row => ({
              key: row.contract_symbol + '/' + row.exchange + '/' + row.expiry_date,
              cells: [row.contract_symbol, row.exchange, row.expiry_date, formatNumber(row.ltp, grouping), row.unit,
                formatNumber(row.open_interest, grouping, 0), <ObservationTime date={row.obs_time} />, row.source],
            }))} />
        </>
      )}
    </>
  );
}
