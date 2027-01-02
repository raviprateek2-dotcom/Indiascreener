/**
 * Idempotent full-India equity universe seeder:
 * 1. Imports remaining NSE equities (BE, BZ, SM, ST, etc.) from EQUITY_L.csv & SME_EQUITY_L.csv.
 * 2. Imports all active BSE-listed equities (ISIN starting with INE) from BSE ListofScripData.
 * 3. Enriches prices from NSE + BSE UDiFF Bhavcopy, and backfills real BSE Mktcap & derived
 *    shares_outstanding (in Crores) where missing.
 *
 * Usage:  npx tsx --env-file=.env.local scripts/seed-nse-universe.ts
 */

import { pool, refreshMaterializedView } from "../src/screener/db/pool.js";
import { NseBhavcopyAdapter } from "../src/screener/ingestion/marketAdapter.js";

const NSE_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
  Accept: "*/*",
  Referer: "https://www.nseindia.com/",
};

const BSE_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
  Accept: "application/json, text/plain, */*",
  Referer: "https://www.bseindia.com/",
  Origin: "https://www.bseindia.com",
};

interface SeedCompany {
  symbol: string;
  name: string;
  isin: string;
  nseSymbol: string | null;
  bseCode: string | null;
  faceValue: number;
  bseMktCap: number;
}

interface BseScripItem {
  SCRIP_CD?: string;
  Scrip_Name?: string;
  Issuer_Name?: string;
  FACE_VALUE?: string;
  ISIN_NUMBER?: string;
  scrip_id?: string;
  Mktcap?: string;
}

interface BseTick {
  isin: string;
  symbol: string;
  close: number;
  high: number;
  low: number;
  tradeDate: string;
}

function parseCsvLine(line: string): string[] {
  const cols: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      cols.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  cols.push(cur.trim());
  return cols;
}

function guessSector(name: string): string {
  const n = name.toUpperCase();
  if (
    n.includes("BANK") ||
    n.includes("FINANCE") ||
    n.includes("NBFC") ||
    n.includes("CAPITAL") ||
    n.includes("SECURITIES") ||
    n.includes("INVEST")
  )
    return "Financial Services";
  if (
    n.includes("TECH") ||
    n.includes("INFOTECH") ||
    n.includes("SOFTWARE") ||
    n.includes("DIGITAL") ||
    n.includes("SYSTEMS")
  )
    return "Technology";
  if (
    n.includes("PHARMA") ||
    n.includes("DRUG") ||
    n.includes("MEDIC") ||
    n.includes("HEALTH") ||
    n.includes("HOSPITAL")
  )
    return "Healthcare";
  if (
    n.includes("ENERGY") ||
    n.includes("POWER") ||
    n.includes("SOLAR") ||
    n.includes("WIND") ||
    n.includes("PETROLEUM") ||
    n.includes("GAS")
  )
    return "Energy";
  if (
    n.includes("INFRA") ||
    n.includes("CONSTRUCT") ||
    n.includes("CEMENT") ||
    n.includes("REALTY") ||
    n.includes("HOUSING") ||
    n.includes("ENGINEERING")
  )
    return "Infrastructure";
  if (
    n.includes("AUTO") ||
    n.includes("MOTOR") ||
    n.includes("VEHICLE") ||
    n.includes("TYRE")
  )
    return "Automobile";
  if (
    n.includes("FMCG") ||
    n.includes("CONSUMER") ||
    n.includes("FOOD") ||
    n.includes("BEVERAGE") ||
    n.includes("SUGAR") ||
    n.includes("TEA")
  )
    return "Consumer Goods";
  if (
    n.includes("METAL") ||
    n.includes("STEEL") ||
    n.includes("ALUMINIUM") ||
    n.includes("COPPER") ||
    n.includes("MINING")
  )
    return "Metals & Mining";
  if (
    n.includes("CHEMICAL") ||
    n.includes("PETRO") ||
    n.includes("FERTILISER") ||
    n.includes("AGRO")
  )
    return "Chemicals";
  if (n.includes("TELECOM") || n.includes("COMMUN")) return "Telecom";
  if (
    n.includes("TEXTILE") ||
    n.includes("SPINNING") ||
    n.includes("APPAREL") ||
    n.includes("GARMENT")
  )
    return "Textiles";
  return "Diversified";
}

async function fetchBseBhavcopyByIsin(): Promise<Map<string, BseTick>> {
  const map = new Map<string, BseTick>();
  const nowIst = new Date(Date.now() + 5.5 * 3600 * 1000);
  for (let lookback = 0; lookback <= 4; lookback++) {
    const d = new Date(nowIst.getTime() - lookback * 86400 * 1000);
    const ymd = d.toISOString().slice(0, 10).replace(/-/g, "");
    const url = `https://www.bseindia.com/download/BhavCopy/Equity/BhavCopy_BSE_CM_0_0_0_${ymd}_F_0000.CSV`;
    const res = await fetch(url, { headers: BSE_HEADERS });
    if (!res.ok) continue;
    const text = await res.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) continue;
    const headers = lines[0]!.split(",").map((h) => h.trim());
    const iIsin = headers.indexOf("ISIN");
    const iSym = headers.indexOf("TckrSymb");
    const iHigh = headers.indexOf("HghPric");
    const iLow = headers.indexOf("LwPric");
    const iClose = headers.indexOf("ClsPric");
    const iDate = headers.indexOf("TradDt");
    for (let r = 1; r < lines.length; r++) {
      const cols = lines[r]!.split(",");
      const isin = (cols[iIsin] || "").trim().toUpperCase();
      const close = parseFloat(cols[iClose] || "0");
      if (!isin || !Number.isFinite(close) || close <= 0) continue;
      map.set(isin, {
        isin,
        symbol: (cols[iSym] || "").trim().toUpperCase(),
        close,
        high: parseFloat(cols[iHigh] || String(close)) || close,
        low: parseFloat(cols[iLow] || String(close)) || close,
        tradeDate:
          (cols[iDate] || "").trim() || new Date().toISOString().slice(0, 10),
      });
    }
    console.log(`Loaded ${map.size} ISIN prices from BSE Bhavcopy (${ymd})`);
    break;
  }
  return map;
}

async function main(): Promise<void> {
  const [eqRes, smeRes, bseRes, bseBhav] = await Promise.all([
    fetch("https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv", {
      headers: NSE_HEADERS,
    }),
    fetch(
      "https://nsearchives.nseindia.com/content/equities/SME_EQUITY_L.csv",
      { headers: NSE_HEADERS },
    ),
    fetch(
      "https://api.bseindia.com/BseIndiaAPI/api/ListofScripData/w?Group=&Scripcode=&industry=&segment=Equity&status=Active",
      { headers: BSE_HEADERS },
    ),
    fetchBseBhavcopyByIsin(),
  ]);

  const byIsin = new Map<string, SeedCompany>();
  const usedSymbols = new Set<string>();

  const ingestNseCsv = async (res: Response) => {
    if (!res.ok) return;
    const lines = (await res.text())
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0);
    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]!);
      if (cols.length < 8) continue;
      const symbol = cols[0]!.trim().toUpperCase().slice(0, 30);
      const name = cols[1]!.trim().slice(0, 255);
      const isin = cols[6]!.trim().toUpperCase().slice(0, 20);
      const faceValue = parseFloat(cols[7]!) || 10;
      if (!symbol || !isin.startsWith("INE") || byIsin.has(isin)) continue;
      byIsin.set(isin, {
        symbol,
        name,
        isin,
        nseSymbol: symbol,
        bseCode: null,
        faceValue,
        bseMktCap: 0,
      });
      usedSymbols.add(symbol);
    }
  };

  await ingestNseCsv(eqRes);
  await ingestNseCsv(smeRes);
  console.log(`NSE EQ+SME equities parsed: ${byIsin.size}`);

  if (bseRes.ok) {
    const bseList = (await bseRes.json()) as BseScripItem[];
    for (const item of bseList) {
      const isin = (item.ISIN_NUMBER || "").trim().toUpperCase().slice(0, 20);
      const bseCode = (item.SCRIP_CD || "").trim().slice(0, 20);
      const rawId = (item.scrip_id || "")
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9._-]/g, "")
        .slice(0, 30);
      const name = (item.Issuer_Name || item.Scrip_Name || "")
        .trim()
        .slice(0, 255);
      const faceValue = parseFloat(item.FACE_VALUE || "10") || 10;
      const mktCap = parseFloat(item.Mktcap || "0") || 0;
      if (!isin.startsWith("INE") || !bseCode) continue;

      const existing = byIsin.get(isin);
      if (existing) {
        existing.bseCode = bseCode;
        if (mktCap > 0) existing.bseMktCap = mktCap;
      } else {
        let symbol = rawId || `BSE_${bseCode}`;
        if (usedSymbols.has(symbol)) {
          symbol = `${rawId.slice(0, 22)}_${bseCode}`.slice(0, 30);
        }
        usedSymbols.add(symbol);
        byIsin.set(isin, {
          symbol,
          name: name || symbol,
          isin,
          nseSymbol: null,
          bseCode,
          faceValue,
          bseMktCap: mktCap,
        });
      }
    }
  }
  console.log(`Combined NSE + BSE unique INE equities: ${byIsin.size}`);

  // Fetch NSE Bhavcopy ticks for NSE-listed symbols
  const nseSymbols = [...byIsin.values()]
    .filter((c) => c.nseSymbol)
    .map((c) => c.symbol);
  const nseTicks = await new NseBhavcopyAdapter().fetchDailyTicks(nseSymbols);
  const nseTickBySym = new Map(
    nseTicks.map((t) => [t.symbol.toUpperCase(), t]),
  );

  // Load existing DB rows
  const existingDb = await pool.query<{
    id: number;
    symbol: string;
    isin: string;
  }>(`SELECT id, symbol, isin FROM companies`);
  const dbIsins = new Set(existingDb.rows.map((r) => r.isin.toUpperCase()));
  const dbSymbols = new Set(existingDb.rows.map((r) => r.symbol.toUpperCase()));

  // Backfill bse_code & shares_outstanding/market_cap on existing companies where missing
  const existingUpdates: Array<{
    isin: string;
    bseCode: string;
    mktCap: number;
  }> = [];
  const toInsert: SeedCompany[] = [];

  for (const c of byIsin.values()) {
    if (dbIsins.has(c.isin) || dbSymbols.has(c.symbol)) {
      if (c.bseCode && c.bseMktCap > 0) {
        existingUpdates.push({
          isin: c.isin,
          bseCode: c.bseCode,
          mktCap: c.bseMktCap,
        });
      }
    } else {
      toInsert.push(c);
    }
  }

  console.log(
    `Backfilling BSE code & Mktcap for ${existingUpdates.length} existing companies...`,
  );
  const BATCH = 250;
  for (let i = 0; i < existingUpdates.length; i += BATCH) {
    const batch = existingUpdates.slice(i, i + BATCH);
    await pool.query(
      `UPDATE companies AS c
       SET bse_code = COALESCE(NULLIF(c.bse_code, ''), u.bse_code),
           market_cap = CASE WHEN c.market_cap = 0 AND u.mkt_cap > 0 THEN u.mkt_cap ELSE c.market_cap END,
           shares_outstanding = CASE
             WHEN c.shares_outstanding = 0 AND u.mkt_cap > 0 AND c.current_price > 0
               THEN ROUND(u.mkt_cap / c.current_price, 2)
             ELSE c.shares_outstanding
           END
       FROM UNNEST($1::varchar[], $2::varchar[], $3::numeric[]) AS u(isin, bse_code, mkt_cap)
       WHERE c.isin = u.isin`,
      [
        batch.map((b) => b.isin),
        batch.map((b) => b.bseCode),
        batch.map((b) => b.mktCap),
      ],
    );
  }

  console.log(`Inserting ${toInsert.length} new companies in batches...`);
  let inserted = 0;
  for (let i = 0; i < toInsert.length; i += BATCH) {
    const batch = toInsert.slice(i, i + BATCH);
    const symbols: string[] = [];
    const names: string[] = [];
    const isins: string[] = [];
    const nseSyms: (string | null)[] = [];
    const bseCodes: (string | null)[] = [];
    const sectors: string[] = [];
    const faceValues: number[] = [];
    const prices: number[] = [];
    const highs: number[] = [];
    const lows: number[] = [];
    const mktCaps: number[] = [];
    const shares: number[] = [];
    const sources: string[] = [];
    const asOfs: string[] = [];

    for (const r of batch) {
      const nTick = r.nseSymbol ? nseTickBySym.get(r.symbol) : undefined;
      const bTick = bseBhav.get(r.isin);
      const close =
        Math.round(((nTick?.exactClose ?? bTick?.close ?? 0) || 0) * 100) / 100;
      const high =
        Math.round(
          ((nTick?.exactHigh ?? bTick?.high ?? close) || close) * 100,
        ) / 100;
      const low =
        Math.round(((nTick?.exactLow ?? bTick?.low ?? close) || close) * 100) /
        100;
      const mktCap = Math.round((r.bseMktCap || 0) * 100) / 100;
      const sharesCr =
        close > 0 && mktCap > 0 ? Math.round((mktCap / close) * 100) / 100 : 0;
      const asOf =
        nTick?.tradeDate ||
        bTick?.tradeDate ||
        new Date().toISOString().slice(0, 10);
      const source = nTick
        ? "NSE_BHAVCOPY"
        : bTick
          ? "BSE_BHAVCOPY"
          : "BSE_SCRIP_MASTER";

      symbols.push(r.symbol);
      names.push(r.name);
      isins.push(r.isin);
      nseSyms.push(r.nseSymbol);
      bseCodes.push(r.bseCode);
      sectors.push(guessSector(r.name));
      faceValues.push(r.faceValue);
      prices.push(close);
      highs.push(high);
      lows.push(low);
      mktCaps.push(mktCap);
      shares.push(sharesCr);
      sources.push(source);
      asOfs.push(asOf);
    }

    const resIns = await pool.query(
      `INSERT INTO companies
         (symbol, name, isin, nse_symbol, bse_code, sector, industry, face_value,
          current_price, high_52w, low_52w, market_cap, shares_outstanding, data_source, as_of)
       SELECT
         u.symbol, u.name, u.isin, u.nse_symbol, u.bse_code, u.sector, u.sector, u.face_value,
         u.current_price, u.high_52w, u.low_52w, u.market_cap, u.shares_outstanding, u.data_source, u.as_of
       FROM UNNEST(
         $1::varchar[], $2::varchar[], $3::varchar[], $4::varchar[], $5::varchar[], $6::varchar[],
         $7::numeric[], $8::numeric[], $9::numeric[], $10::numeric[], $11::numeric[], $12::numeric[],
         $13::varchar[], $14::date[]
       ) AS u(symbol, name, isin, nse_symbol, bse_code, sector, face_value, current_price, high_52w, low_52w, market_cap, shares_outstanding, data_source, as_of)
       ON CONFLICT DO NOTHING`,
      [
        symbols,
        names,
        isins,
        nseSyms,
        bseCodes,
        sectors,
        faceValues,
        prices,
        highs,
        lows,
        mktCaps,
        shares,
        sources,
        asOfs,
      ],
    );
    inserted += resIns.rowCount || 0;
  }

  console.log(
    `Inserted ${inserted} new companies. Refreshing mv_company_ttm_ratios...`,
  );
  await refreshMaterializedView();

  const totalRes = await pool.query<{ cnt: string }>(
    `SELECT COUNT(*)::text AS cnt FROM companies`,
  );
  console.log(`Done! Total real companies in DB: ${totalRes.rows[0]?.cnt}`);
  await pool.end();
}

main().catch((e) => {
  console.error("Fatal:", e);
  process.exit(1);
});
