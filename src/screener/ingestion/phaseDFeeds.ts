import { inflateRawSync } from 'node:zlib';
import { pool } from '../db/pool.js';
import { computeBlackScholesGreeks } from '../application/derivativesAndCommodities.js';

const ARCHIVE_HEADERS = { 'User-Agent': 'Mozilla/5.0' };
const MONTHS_UPPER: Record<string, string> = {
  JAN: '01', FEB: '02', MAR: '03', APR: '04', MAY: '05', JUN: '06',
  JUL: '07', AUG: '08', SEP: '09', OCT: '10', NOV: '11', DEC: '12',
};

function parseCsvLine(line: string): string[] {
  const cols: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') inQuotes = !inQuotes;
    else if (ch === ',' && !inQuotes) {
      cols.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cols.push(cur.trim());
  return cols;
}

/**
 * Extracts the first entry from a standard PKZIP buffer using built-in zlib.
 */
function unzipFirstFileText(buf: Buffer): string | null {
  if (buf.length < 30 || buf.readUInt32LE(0) !== 0x04034b50) return null;
  const method = buf.readUInt16LE(8);
  const compressedSize = buf.readUInt32LE(18);
  const nameLen = buf.readUInt16LE(26);
  const extraLen = buf.readUInt16LE(28);
  const dataStart = 30 + nameLen + extraLen;
  const slice = compressedSize > 0 ? buf.subarray(dataStart, dataStart + compressedSize) : buf.subarray(dataStart);
  if (method === 0) return slice.toString('utf8');
  if (method === 8) return inflateRawSync(slice).toString('utf8');
  return null;
}

function solveImpliedVolPct(spot: number, strike: number, tYears: number, marketPrice: number, optionType: 'CE' | 'PE'): number | null {
  if (spot <= 0 || strike <= 0 || tYears <= 0 || marketPrice <= 0) return null;
  const intrinsic = Math.max(0, optionType === 'CE' ? spot - strike : strike - spot);
  if (marketPrice <= intrinsic + 0.05) return null;
  const r = 0.065;
  let lo = 0.02;
  let hi = 2.0;
  let iv = 0.15;
  const normCdf = (x: number): number => {
    const t = 1 / (1 + 0.2316419 * Math.abs(x));
    const d = 0.3989423 * Math.exp((-x * x) / 2);
    const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return x > 0 ? 1 - p : p;
  };
  for (let i = 0; i < 28; i++) {
    iv = (lo + hi) / 2;
    const sqrtT = Math.sqrt(tYears);
    const d1 = (Math.log(spot / strike) + (r + 0.5 * iv * iv) * tYears) / (iv * sqrtT);
    const d2 = d1 - iv * sqrtT;
    const price = optionType === 'CE'
      ? spot * normCdf(d1) - strike * Math.exp(-r * tYears) * normCdf(d2)
      : strike * Math.exp(-r * tYears) * normCdf(-d2) - spot * normCdf(-d1);
    if (price > marketPrice) hi = iv;
    else lo = iv;
  }
  return Math.round(iv * 10000) / 100;
}

/**
 * Syncs latest NSE index valuations (P/E, P/B, Div Yield) for key indices from NSE archives.
 */
export async function syncIndexValuationSnapshot(): Promise<{ upserted: number }> {
  const TARGETS = new Set(['NIFTY 50', 'NIFTY BANK', 'NIFTY IT', 'NIFTY NEXT 50', 'NIFTY MIDCAP 100', 'NIFTY SMALLCAP 100']);
  const now = new Date();
  for (let back = 0; back < 5; back++) {
    const dt = new Date(now.getTime() - back * 86400000);
    const dd = String(dt.getUTCDate()).padStart(2, '0');
    const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const yyyy = dt.getUTCFullYear();
    const res = await fetch(`https://nsearchives.nseindia.com/content/indices/ind_close_all_${dd}${mm}${yyyy}.csv`, {
      headers: ARCHIVE_HEADERS,
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) continue;
    const text = await res.text();
    if (!text.includes('Index Name')) continue;
    const lines = text.split(/\r?\n/).filter(Boolean);
    let upserted = 0;
    for (let i = 1; i < lines.length; i++) {
      const c = parseCsvLine(lines[i]!);
      if (c.length < 13) continue;
      const idxName = (c[0] || '').trim().toUpperCase();
      if (!TARGETS.has(idxName)) continue;
      const dm = (c[1] || '').trim().match(/^(\d{2})-(\d{2})-(\d{4})$/);
      if (!dm) continue;
      const obsDate = `${dm[3]}-${dm[2]}-${dm[1]}`;
      const num = (v?: string) => (v && v !== '-' && Number.isFinite(parseFloat(v)) ? parseFloat(v) : null);
      const resUp = await pool.query(
        `INSERT INTO index_valuation_history (index_symbol, obs_date, close_value, pe_ratio, pb_ratio, dividend_yield, source)
         VALUES ($1, $2::date, $3, $4, $5, $6, 'NSE_INDEX_VALUATION')
         ON CONFLICT (index_symbol, obs_date) DO UPDATE SET
           close_value = COALESCE(EXCLUDED.close_value, index_valuation_history.close_value),
           pe_ratio = COALESCE(EXCLUDED.pe_ratio, index_valuation_history.pe_ratio),
           pb_ratio = COALESCE(EXCLUDED.pb_ratio, index_valuation_history.pb_ratio),
           dividend_yield = COALESCE(EXCLUDED.dividend_yield, index_valuation_history.dividend_yield)`,
        [idxName, obsDate, num(c[5]), num(c[10]), num(c[11]), num(c[12])]
      );
      upserted += resUp.rowCount || 0;
    }
    if (upserted > 0) return { upserted };
  }
  return { upserted: 0 };
}

/**
 * Syncs NSE F&O MWPL ban list from fo_secban.csv.
 */
export async function syncFnoBanList(): Promise<{ upserted: number }> {
  const res = await fetch('https://nsearchives.nseindia.com/content/fo/fo_secban.csv', {
    headers: ARCHIVE_HEADERS,
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return { upserted: 0 };
  const lines = (await res.text()).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return { upserted: 0 };
  let banDate = new Date().toISOString().slice(0, 10);
  const dm = lines[0]!.match(/(\d{2})-([A-Za-z]{3})-(\d{4})/);
  if (dm && MONTHS_UPPER[dm[2]!.toUpperCase()]) {
    banDate = `${dm[3]}-${MONTHS_UPPER[dm[2]!.toUpperCase()]}-${dm[1]}`;
  }
  let upserted = 0;
  for (let i = 1; i < lines.length; i++) {
    const parts = lines[i]!.split(',');
    const sym = (parts[1] || parts[0] || '').trim().toUpperCase();
    if (!/^[A-Z0-9&-]{2,20}$/.test(sym)) continue;
    const r = await pool.query(
      `INSERT INTO fno_ban_list (exchange_date, symbol, mwpl_pct, status, source)
       VALUES ($1::date, $2, NULL, 'BAN', 'NSE_MWPL_BAN')
       ON CONFLICT (exchange_date, symbol) DO UPDATE SET status = 'BAN', source = 'NSE_MWPL_BAN'`,
      [banDate, sym]
    );
    upserted += r.rowCount || 0;
  }
  return { upserted };
}

/**
 * Syncs AMFI daily mutual fund NAVs for Direct & Regular Growth schemes.
 */
export async function syncAmfiMutualFunds(limit = 3000): Promise<{ upserted: number }> {
  const res = await fetch('https://www.amfiindia.com/spages/NAVAll.txt', { signal: AbortSignal.timeout(15000) });
  if (!res.ok) return { upserted: 0 };
  const lines = (await res.text()).split(/\r?\n/);
  let curCategory = 'Open Ended';
  let curAmc = 'Mutual Fund';
  const rows: Array<{
    code: string; name: string; amc: string; cat: string; plan: string; nav: number; navDate: string;
  }> = [];

  for (const line of lines) {
    const t = line.trim();
    if (!t || t.startsWith('Scheme Code;')) continue;
    if (!t.includes(';')) {
      if (t.includes('Schemes(')) curCategory = t.replace(/^.*?\((.*?)\).*$/, '$1').slice(0, 80) || 'Open Ended';
      else curAmc = t.slice(0, 120);
      continue;
    }
    const cols = t.split(';');
    if (cols.length < 6) continue;
    const code = cols[0]!.trim();
    if (!/^\d{5,8}$/.test(code)) continue;
    const name = cols[3]!.trim();
    const navStr = cols.length >= 8 ? cols[6]!.trim() : cols[4]!.trim();
    const dateStr = cols.length >= 8 ? cols[7]!.trim() : cols[5]!.trim();
    const nav = parseFloat(navStr);
    if (!Number.isFinite(nav) || nav <= 0) continue;
    const dm = dateStr.match(/^(\d{2})-([A-Za-z]{3})-(\d{4})$/);
    if (!dm || !MONTHS_UPPER[dm[2]!.toUpperCase()]) continue;
    const navDate = `${dm[3]}-${MONTHS_UPPER[dm[2]!.toUpperCase()]}-${dm[1]}`;
    const lower = name.toLowerCase();
    if (!lower.includes('growth')) continue;
    rows.push({
      code,
      name,
      amc: curAmc,
      cat: curCategory,
      plan: lower.includes('direct') ? 'Direct' : 'Regular',
      nav,
      navDate,
    });
    if (rows.length >= limit) break;
  }

  let upserted = 0;
  for (let i = 0; i < rows.length; i += 250) {
    const b = rows.slice(i, i + 250);
    const r = await pool.query(
      `INSERT INTO mutual_fund_schemes
         (scheme_code, scheme_name, amc_name, category, plan_type, option_type, nav, nav_date, source)
       SELECT u.c, u.n, u.amc, u.cat, u.pt, 'Growth', u.nav, u.nd, 'AMFI_NAV_ALL'
       FROM UNNEST($1::varchar[], $2::text[], $3::varchar[], $4::varchar[], $5::varchar[], $6::numeric[], $7::date[])
         AS u(c, n, amc, cat, pt, nav, nd)
       ON CONFLICT (scheme_code) DO UPDATE SET
         scheme_name = EXCLUDED.scheme_name,
         nav = EXCLUDED.nav,
         nav_date = EXCLUDED.nav_date,
         source = EXCLUDED.source`,
      [b.map((x) => x.code), b.map((x) => x.name), b.map((x) => x.amc), b.map((x) => x.cat), b.map((x) => x.plan), b.map((x) => x.nav), b.map((x) => x.navDate)]
    );
    upserted += r.rowCount || 0;
  }
  return { upserted };
}

/**
 * Syncs latest NIFTY & BANKNIFTY option chain snapshots from NSE F&O UDiFF Bhavcopy.
 */
export async function syncIndexOptionChainFromBhavcopy(): Promise<{ upserted: number }> {
  const now = new Date();
  for (let back = 0; back < 5; back++) {
    const dt = new Date(now.getTime() - back * 86400000);
    const ymd = dt.toISOString().slice(0, 10).replace(/-/g, '');
    const res = await fetch(`https://nsearchives.nseindia.com/content/fo/BhavCopy_NSE_FO_0_0_0_${ymd}_F_0000.csv.zip`, {
      headers: ARCHIVE_HEADERS,
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) continue;
    const csv = unzipFirstFileText(Buffer.from(await res.arrayBuffer()));
    if (!csv || !csv.includes('FinInstrmTp')) continue;
    const lines = csv.split(/\r?\n/);
    const bySymExp = new Map<string, Array<{
      sym: string; exp: string; strike: number; optType: 'CE' | 'PE'; ltp: number; spot: number; oi: number; oiChg: number; vol: number;
    }>>();

    for (let i = 1; i < lines.length; i++) {
      const c = lines[i]!.split(',');
      if (c.length < 25 || c[4] !== 'IDO') continue;
      const sym = c[7]!;
      if (sym !== 'NIFTY' && sym !== 'BANKNIFTY') continue;
      const optType = c[12] === 'CE' ? 'CE' : c[12] === 'PE' ? 'PE' : null;
      if (!optType) continue;
      const strike = parseFloat(c[11]!);
      const ltp = parseFloat(c[17]!);
      const spot = parseFloat(c[20]!);
      if (!Number.isFinite(strike) || !Number.isFinite(spot)) continue;
      const key = `${sym}|${c[9]}`;
      const arr = bySymExp.get(key) || [];
      arr.push({
        sym, exp: c[9]!, strike, optType, ltp: Number.isFinite(ltp) ? ltp : 0, spot,
        oi: parseInt(c[22]!, 10) || 0, oiChg: parseInt(c[23]!, 10) || 0, vol: parseInt(c[24]!, 10) || 0,
      });
      bySymExp.set(key, arr);
    }

    const snapTs = `${dt.toISOString().slice(0, 10)}T10:00:00Z`;
    const selected: Array<{
      sym: string; exp: string; strike: number; optType: 'CE' | 'PE'; ltp: number; oi: number; oiChg: number; vol: number;
      ivPct: number | null; delta: number | null; gamma: number | null; theta: number | null; vega: number | null;
    }> = [];

    for (const idx of ['NIFTY', 'BANKNIFTY']) {
      const exps = Array.from(bySymExp.keys()).filter((k) => k.startsWith(`${idx}|`)).map((k) => k.split('|')[1]!).sort().slice(0, 2);
      for (const exp of exps) {
        const all = bySymExp.get(`${idx}|${exp}`) || [];
        const spot = all[0]?.spot || 0;
        const strikes = new Set(Array.from(new Set(all.map((r) => r.strike))).sort((a, b) => Math.abs(a - spot) - Math.abs(b - spot)).slice(0, 25));
        const tYears = Math.max(1 / 365, (new Date(`${exp}T10:00:00Z`).getTime() - new Date(snapTs).getTime()) / (365 * 86400000));
        for (const r of all) {
          if (!strikes.has(r.strike)) continue;
          const ivPct = solveImpliedVolPct(r.spot, r.strike, tYears, r.ltp, r.optType);
          const greeks = ivPct !== null
            ? computeBlackScholesGreeks({ spot: r.spot, strike: r.strike, timeYears: tYears, rate: 0.065, ivDecimal: ivPct / 100, optionType: r.optType })
            : null;
          selected.push({
            ...r,
            ivPct,
            delta: greeks?.delta ?? null,
            gamma: greeks?.gamma ?? null,
            theta: greeks?.thetaPerDay ?? null,
            vega: greeks?.vegaPer1Pct ?? null,
          });
        }
      }
    }

    let upserted = 0;
    for (let i = 0; i < selected.length; i += 200) {
      const b = selected.slice(i, i + 200);
      const r = await pool.query(
        `INSERT INTO index_option_chains
           (index_symbol, expiry_date, strike_price, option_type, ltp, open_interest, oi_change, volume, implied_vol_pct, delta, gamma, theta, vega, snapshot_time, source)
         SELECT u.sym, u.exp, u.str, u.ot, u.ltp, u.oi, u.oic, u.vol, u.iv, u.d, u.g, u.th, u.v, $14::timestamptz, 'NSE_FO_BHAVCOPY'
         FROM UNNEST($1::varchar[], $2::date[], $3::numeric[], $4::varchar[], $5::numeric[], $6::bigint[], $7::bigint[], $8::bigint[], $9::numeric[], $10::numeric[], $11::numeric[], $12::numeric[], $13::numeric[])
           AS u(sym, exp, str, ot, ltp, oi, oic, vol, iv, d, g, th, v)
         ON CONFLICT (index_symbol, expiry_date, strike_price, option_type) DO UPDATE SET
           ltp = EXCLUDED.ltp, open_interest = EXCLUDED.open_interest, oi_change = EXCLUDED.oi_change, volume = EXCLUDED.volume,
           implied_vol_pct = EXCLUDED.implied_vol_pct, delta = EXCLUDED.delta, gamma = EXCLUDED.gamma, theta = EXCLUDED.theta, vega = EXCLUDED.vega,
           snapshot_time = EXCLUDED.snapshot_time, source = EXCLUDED.source`,
        [
          b.map((x) => x.sym), b.map((x) => x.exp), b.map((x) => x.strike), b.map((x) => x.optType), b.map((x) => x.ltp),
          b.map((x) => x.oi), b.map((x) => x.oiChg), b.map((x) => x.vol), b.map((x) => x.ivPct),
          b.map((x) => x.delta), b.map((x) => x.gamma), b.map((x) => x.theta), b.map((x) => x.vega), snapTs,
        ]
      );
      upserted += r.rowCount || 0;
    }
    return { upserted };
  }
  return { upserted: 0 };
}

/**
 * Syncs daily FII/DII cash flows and fortnightly sector FPI flows.
 */
export async function syncInstitutionalAndSectorFlows(): Promise<{ flows: number; sectors: number }> {
  let flows = 0;
  let sectors = 0;
  const parseNum = (v: unknown): number | null => {
    if (v === null || v === undefined) return null;
    const n = parseFloat(String(v).replace(/,/g, ''));
    return Number.isFinite(n) ? n : null;
  };

  try {
    const cashHtml = await (await fetch('https://www.moneycontrol.com/markets/fii-dii-data/cash/', {
      headers: ARCHIVE_HEADERS,
      signal: AbortSignal.timeout(10000),
    })).text();
    const m = cashHtml.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    if (m) {
      const j = JSON.parse(m[1]!) as { props?: { pageProps?: { FiiDiiData?: { fiiDiiData?: Array<Record<string, string>> } } } };
      for (const d of j?.props?.pageProps?.FiiDiiData?.fiiDiiData || []) {
        if (!d.date || !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) continue;
        for (const [cat, buy, sell, net] of [
          ['FII', parseNum(d.fiiPurchase), parseNum(d.fiiSales), parseNum(d.fiiNet)],
          ['DII', parseNum(d.diiPurchase), parseNum(d.diiSale), parseNum(d.diiNet)],
        ] as const) {
          if (net === null) continue;
          const r = await pool.query(
            `INSERT INTO institutional_flows_daily (flow_date, category, gross_buy_cr, gross_sell_cr, net_flow_cr, source, as_of)
             VALUES ($1::date, $2, $3, $4, $5, 'NSE_FII_DII_EOD', $1::date)
             ON CONFLICT (flow_date, category) DO UPDATE SET
               gross_buy_cr = COALESCE(EXCLUDED.gross_buy_cr, institutional_flows_daily.gross_buy_cr),
               gross_sell_cr = COALESCE(EXCLUDED.gross_sell_cr, institutional_flows_daily.gross_sell_cr),
               net_flow_cr = EXCLUDED.net_flow_cr, as_of = EXCLUDED.as_of`,
            [d.date, cat, buy, sell, net]
          );
          flows += r.rowCount || 0;
        }
      }
    }
  } catch {
    // Non-fatal
  }

  try {
    const secHtml = await (await fetch('https://www.moneycontrol.com/markets/fii-dii-data/fpi-sectoral-activity/', {
      headers: ARCHIVE_HEADERS,
      signal: AbortSignal.timeout(10000),
    })).text();
    const m = secHtml.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    if (m) {
      const j = JSON.parse(m[1]!) as { props?: { pageProps?: { FiiDiiData?: { fiiDiiData?: Array<{ sector?: string; fpiData?: Array<{ value?: number; fdate?: string }> }> } } } };
      const yr = String(new Date().getUTCFullYear());
      for (const s of j?.props?.pageProps?.FiiDiiData?.fiiDiiData || []) {
        const sectorName = (s.sector || '').trim().slice(0, 120);
        if (!sectorName) continue;
        for (const fp of s.fpiData || []) {
          const dm = (fp.fdate || '').trim().match(/^(\d{1,2})\s+([A-Za-z]{3})$/);
          if (!dm || !MONTHS_UPPER[dm[2]!.toUpperCase()]) continue;
          const periodEnd = `${yr}-${MONTHS_UPPER[dm[2]!.toUpperCase()]}-${dm[1]!.padStart(2, '0')}`;
          const net = parseNum(fp.value);
          if (net === null) continue;
          const r = await pool.query(
            `INSERT INTO sector_fpi_flows (period_end, period_type, sector_name, net_flow_cr, unit, definition_note, source)
             VALUES ($1::date, 'FORTNIGHTLY', $2, $3, 'INR_CR', 'Fortnightly net FPI equity investment by sector', 'NSDL_FPI_SECTOR')
             ON CONFLICT (period_end, period_type, sector_name) DO UPDATE SET net_flow_cr = EXCLUDED.net_flow_cr`,
            [periodEnd, sectorName, net]
          );
          sectors += r.rowCount || 0;
        }
      }
    }
  } catch {
    // Non-fatal
  }
  return { flows, sectors };
}

/**
 * Syncs NSE MTF eligibility and VaR/ELM haircuts from NSE Clearing archives.
 */
export async function syncMtfEligibility(): Promise<{ upserted: number }> {
  const now = new Date();
  for (let back = 0; back < 5; back++) {
    const dt = new Date(now.getTime() - back * 86400000);
    const dd = String(dt.getUTCDate()).padStart(2, '0');
    const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const yyyy = dt.getUTCFullYear();
    const res = await fetch(`https://nsearchives.nseindia.com/archives/nsccl/var/C_VAR1_${dd}${mm}${yyyy}_6.DAT`, {
      headers: ARCHIVE_HEADERS,
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) continue;
    const lines = (await res.text()).split(/\r?\n/);
    const rawDate = (lines[0] || '').split(',')[1] || `${dd}${mm}${yyyy}`;
    const effDate = `${rawDate.slice(4, 8)}-${rawDate.slice(2, 4)}-${rawDate.slice(0, 2)}`;
    const bySym = new Map<string, { sym: string; eligible: boolean; haircut: number }>();
    for (let i = 1; i < lines.length; i++) {
      const c = lines[i]!.split(',');
      if (c[0] !== '20' || c.length < 10) continue;
      const sym = (c[1] || '').trim().toUpperCase();
      const series = (c[2] || '').trim().toUpperCase();
      const haircut = parseFloat(c[9]!);
      if (!sym || !['EQ', 'BE', 'BZ', 'SM', 'ST'].includes(series) || !Number.isFinite(haircut)) continue;
      if (!bySym.has(sym) || series === 'EQ') {
        bySym.set(sym, { sym, eligible: series === 'EQ' && haircut <= 35, haircut });
      }
    }
    const rows = Array.from(bySym.values());
    let upserted = 0;
    for (let i = 0; i < rows.length; i += 250) {
      const b = rows.slice(i, i + 250);
      const r = await pool.query(
        `INSERT INTO mtf_eligibility (effective_date, symbol, exchange, eligible, haircut_pct, source)
         SELECT $1::date, u.s, 'NSE', u.el, u.hc, 'NSE_CC_VAR_ELM'
         FROM UNNEST($2::varchar[], $3::boolean[], $4::numeric[]) AS u(s, el, hc)
         ON CONFLICT (effective_date, symbol, exchange) DO UPDATE SET
           eligible = EXCLUDED.eligible, haircut_pct = EXCLUDED.haircut_pct, source = EXCLUDED.source`,
        [effDate, b.map((x) => x.sym), b.map((x) => x.eligible), b.map((x) => x.haircut)]
      );
      upserted += r.rowCount || 0;
    }
    return { upserted };
  }
  return { upserted: 0 };
}

/**
 * Syncs NSE SLB eligible securities from slb_elg_sec.csv.
 */
export async function syncSlbEligible(): Promise<{ upserted: number }> {
  const res = await fetch('https://nsearchives.nseindia.com/content/slbs/slb_elg_sec.csv', {
    headers: ARCHIVE_HEADERS,
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) return { upserted: 0 };
  const lines = (await res.text()).split(/\r?\n/);
  const syms = new Set<string>();
  for (let i = 1; i < lines.length; i++) {
    const c = lines[i]!.split(',');
    const sym = (c[1] || '').trim().toUpperCase();
    if (c.length >= 4 && sym && (c[3] || '').trim().toUpperCase() === 'E' && /^[A-Z0-9&-]{2,20}$/.test(sym)) {
      syms.add(sym);
    }
  }
  const arr = Array.from(syms);
  const obsDate = new Date().toISOString().slice(0, 10);
  let upserted = 0;
  for (let i = 0; i < arr.length; i += 250) {
    const b = arr.slice(i, i + 250);
    const r = await pool.query(
      `INSERT INTO slb_data (obs_date, venue, instrument, tenor, lending_fee_pct, volume_shares, units, source)
       SELECT $1::date, 'NSE', u.s, '1M', NULL, NULL, 'SHARES', 'NSE_SLB_ELIGIBLE'
       FROM UNNEST($2::varchar[]) AS u(s)
       ON CONFLICT (obs_date, venue, instrument, tenor) DO UPDATE SET source = EXCLUDED.source`,
      [obsDate, b]
    );
    upserted += r.rowCount || 0;
  }
  return { upserted };
}

/**
 * Orchestrates daily Phase D market-context & derivatives refreshers (non-fatal per feed).
 */
export async function syncPhaseDMarketFeeds(): Promise<Record<string, number>> {
  const [valRes, banRes, mfRes, ocRes, flowRes, mtfRes, slbRes] = await Promise.allSettled([
    syncIndexValuationSnapshot(),
    syncFnoBanList(),
    syncAmfiMutualFunds(3000),
    syncIndexOptionChainFromBhavcopy(),
    syncInstitutionalAndSectorFlows(),
    syncMtfEligibility(),
    syncSlbEligible(),
  ]);
  return {
    indexValuations: valRes.status === 'fulfilled' ? valRes.value.upserted : 0,
    fnoBan: banRes.status === 'fulfilled' ? banRes.value.upserted : 0,
    mutualFunds: mfRes.status === 'fulfilled' ? mfRes.value.upserted : 0,
    optionContracts: ocRes.status === 'fulfilled' ? ocRes.value.upserted : 0,
    institutionalFlows: flowRes.status === 'fulfilled' ? flowRes.value.flows : 0,
    sectorFpi: flowRes.status === 'fulfilled' ? flowRes.value.sectors : 0,
    mtfEligibility: mtfRes.status === 'fulfilled' ? mtfRes.value.upserted : 0,
    slbEligible: slbRes.status === 'fulfilled' ? slbRes.value.upserted : 0,
  };
}
