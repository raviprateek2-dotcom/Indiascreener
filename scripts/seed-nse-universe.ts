/**
 * One-time / idempotent seed script: imports all NSE-listed EQ/BL equities from
 * EQUITY_L.csv into the companies table, enriched with real closing prices from
 * the latest NSE UDiFF Bhavcopy.
 *
 * Usage:  npx tsx --env-file=.env.local scripts/seed-nse-universe.ts
 */

import { pool, refreshMaterializedView } from '../src/screener/db/pool.js';
import { NseBhavcopyAdapter } from '../src/screener/ingestion/marketAdapter.js';

const NSE_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
  Accept: '*/*',
  Referer: 'https://www.nseindia.com/',
};

interface EquityRow {
  symbol: string;
  name: string;
  series: string;
  isin: string;
  faceValue: number;
}

function parseCsvLine(line: string): string[] {
  const cols: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      cols.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cols.push(cur.trim());
  return cols;
}

function guessSector(name: string): string {
  const n = name.toUpperCase();
  if (n.includes('BANK') || n.includes('FINANCE') || n.includes('NBFC') || n.includes('CAPITAL') || n.includes('SECURITIES')) return 'Financial Services';
  if (n.includes('TECH') || n.includes('INFOTECH') || n.includes('SOFTWARE') || n.includes('DIGITAL') || n.includes('SYSTEMS')) return 'Technology';
  if (n.includes('PHARMA') || n.includes('DRUG') || n.includes('MEDIC') || n.includes('HEALTH') || n.includes('HOSPITAL')) return 'Healthcare';
  if (n.includes('ENERGY') || n.includes('POWER') || n.includes('SOLAR') || n.includes('WIND') || n.includes('PETROLEUM') || n.includes('GAS')) return 'Energy';
  if (n.includes('INFRA') || n.includes('CONSTRUCT') || n.includes('CEMENT') || n.includes('REALTY') || n.includes('HOUSING') || n.includes('ENGINEERING')) return 'Infrastructure';
  if (n.includes('AUTO') || n.includes('MOTOR') || n.includes('VEHICLE') || n.includes('TYRE')) return 'Automobile';
  if (n.includes('FMCG') || n.includes('CONSUMER') || n.includes('FOOD') || n.includes('BEVERAGE') || n.includes('SUGAR') || n.includes('TEA')) return 'Consumer Goods';
  if (n.includes('METAL') || n.includes('STEEL') || n.includes('ALUMINIUM') || n.includes('COPPER') || n.includes('MINING')) return 'Metals & Mining';
  if (n.includes('CHEMICAL') || n.includes('PETRO') || n.includes('FERTILISER') || n.includes('AGRO')) return 'Chemicals';
  if (n.includes('TELECOM') || n.includes('COMMUN')) return 'Telecom';
  if (n.includes('TEXTILE') || n.includes('SPINNING') || n.includes('APPAREL') || n.includes('GARMENT')) return 'Textiles';
  return 'Diversified';
}

async function main(): Promise<void> {
  console.log('Fetching EQUITY_L.csv from NSE archives...');
  const res = await fetch('https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv', {
    headers: NSE_HEADERS,
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} from EQUITY_L.csv`);

  const text = await res.text();
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  console.log(`Found ${lines.length - 1} equity rows in EQUITY_L.csv`);

  const rows: EquityRow[] = [];
  const seenIsins = new Set<string>();
  const seenSymbols = new Set<string>();

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]!);
    if (cols.length < 8) continue;
    const symbol = cols[0]!.trim().toUpperCase().slice(0, 30);
    const name = cols[1]!.trim().slice(0, 255);
    const series = cols[2]!.trim().toUpperCase();
    const isin = cols[6]!.trim().toUpperCase().slice(0, 20);
    const faceValue = parseFloat(cols[7]!) || 10;

    if (!['EQ', 'BL'].includes(series)) continue;
    if (!isin || !symbol || seenIsins.has(isin) || seenSymbols.has(symbol)) continue;
    seenIsins.add(isin);
    seenSymbols.add(symbol);
    rows.push({ symbol, name, series, isin, faceValue });
  }

  console.log(`Parsed ${rows.length} unique EQ/BL equities`);

  // Fetch live Bhavcopy ticks for all symbols so newly seeded companies have real prices
  const bhavcopy = new NseBhavcopyAdapter();
  const ticks = await bhavcopy.fetchDailyTicks(rows.map((r) => r.symbol));
  const tickBySymbol = new Map(ticks.map((t) => [t.symbol.toUpperCase(), t]));
  console.log(`Matched ${tickBySymbol.size} equities in latest NSE Bhavcopy`);

  const existing = await pool.query<{ symbol: string; isin: string }>(`SELECT symbol, isin FROM companies`);
  const existingSymbols = new Set(existing.rows.map((r) => r.symbol.toUpperCase()));
  const existingIsins = new Set(existing.rows.map((r) => r.isin.toUpperCase()));
  console.log(`${existingSymbols.size} companies already in DB`);

  const toInsert = rows.filter((r) => !existingSymbols.has(r.symbol) && !existingIsins.has(r.isin));
  console.log(`Inserting ${toInsert.length} new NSE-listed companies in batches...`);

  let inserted = 0;
  const BATCH = 250;

  for (let i = 0; i < toInsert.length; i += BATCH) {
    const batch = toInsert.slice(i, i + BATCH);
    const symbols: string[] = [];
    const names: string[] = [];
    const isins: string[] = [];
    const sectors: string[] = [];
    const industries: string[] = [];
    const faceValues: number[] = [];
    const prices: number[] = [];
    const highs: number[] = [];
    const lows: number[] = [];
    const sources: string[] = [];
    const asOfs: string[] = [];

    for (const r of batch) {
      const tick = tickBySymbol.get(r.symbol);
      const sector = guessSector(r.name);
      const close = tick?.exactClose !== undefined ? Math.round(tick.exactClose * 100) / 100 : 0;
      const high = tick?.exactHigh !== undefined ? Math.round(tick.exactHigh * 100) / 100 : close;
      const low = tick?.exactLow !== undefined ? Math.round(tick.exactLow * 100) / 100 : close;
      const asOf = tick?.tradeDate || new Date().toISOString().slice(0, 10);

      symbols.push(r.symbol);
      names.push(r.name);
      isins.push(r.isin);
      sectors.push(sector);
      industries.push(sector);
      faceValues.push(r.faceValue);
      prices.push(close);
      highs.push(high);
      lows.push(low);
      sources.push(tick ? 'NSE_BHAVCOPY' : 'NSE_EQUITY_L');
      asOfs.push(asOf);
    }

    const resIns = await pool.query(
      `INSERT INTO companies
         (symbol, name, isin, nse_symbol, sector, industry, face_value,
          current_price, high_52w, low_52w, market_cap, shares_outstanding, data_source, as_of)
       SELECT
         u.symbol, u.name, u.isin, u.symbol, u.sector, u.industry, u.face_value,
         u.current_price, u.high_52w, u.low_52w, 0, 0, u.data_source, u.as_of
       FROM UNNEST(
         $1::varchar[], $2::varchar[], $3::varchar[], $4::varchar[], $5::varchar[],
         $6::numeric[], $7::numeric[], $8::numeric[], $9::numeric[], $10::varchar[], $11::date[]
       ) AS u(symbol, name, isin, sector, industry, face_value, current_price, high_52w, low_52w, data_source, as_of)
       ON CONFLICT (symbol) DO NOTHING`,
      [symbols, names, isins, sectors, industries, faceValues, prices, highs, lows, sources, asOfs]
    );
    inserted += resIns.rowCount || 0;
    console.log(`  ... ${Math.min(i + BATCH, toInsert.length)} / ${toInsert.length} (inserted total: ${inserted})`);
  }

  console.log('Refreshing mv_company_ttm_ratios...');
  await refreshMaterializedView();

  const totalRes = await pool.query<{ cnt: string }>(`SELECT COUNT(*)::text AS cnt FROM companies`);
  console.log(`Done! Total companies in DB: ${totalRes.rows[0]?.cnt}`);
  await pool.end();
}

main().catch((e) => {
  console.error('Fatal:', e);
  process.exit(1);
});
