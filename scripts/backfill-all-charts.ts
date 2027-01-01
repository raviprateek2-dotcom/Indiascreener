/**
 * Batch-backfills real EOD OHLCV candles into `price_history` for ALL 4,972 companies:
 * 1. Fetches up to 25 calendar days (~18 trading days) of official NSE + BSE Bhavcopy archives
 *    and bulk-inserts all matched ISINs into `price_history` (ON CONFLICT DO NOTHING).
 * 2. Hydrates 1Y (247+ daily candles) via Yahoo Finance concurrently for top 300 companies
 *    that still have < 30 rows.
 *
 * Usage: npx tsx --env-file=.env.local scripts/backfill-all-charts.ts
 */

import zlib from "zlib";
import { pool } from "../src/screener/db/pool.js";
import { hydrateCompanyPriceHistoryIfNeeded } from "../src/screener/ingestion/priceHistoryHydrator.js";

const NSE_H = {
  "User-Agent": "Mozilla/5.0",
  Accept: "*/*",
  Referer: "https://www.nseindia.com/",
};
const BSE_H = {
  "User-Agent": "Mozilla/5.0",
  Accept: "*/*",
  Referer: "https://www.bseindia.com/",
};

function extractCsvFromZip(zipBuf: Buffer): string {
  let eocd = -1;
  for (
    let i = zipBuf.length - 22;
    i >= Math.max(0, zipBuf.length - 65557);
    i--
  ) {
    if (zipBuf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd === -1) return "";
  const cd = zipBuf.readUInt32LE(eocd + 16);
  const method = zipBuf.readUInt16LE(cd + 10);
  const compSize = zipBuf.readUInt32LE(cd + 20);
  const local = zipBuf.readUInt32LE(cd + 42);
  const nLen = zipBuf.readUInt16LE(local + 26);
  const eLen = zipBuf.readUInt16LE(local + 28);
  const comp = zipBuf.subarray(
    local + 30 + nLen + eLen,
    local + 30 + nLen + eLen + compSize,
  );
  return (method === 0 ? comp : zlib.inflateRawSync(comp)).toString("utf-8");
}

function parseBhavRows(
  csvText: string,
  src: string,
  target: Map<
    string,
    {
      open: number;
      high: number;
      low: number;
      close: number;
      vol: number;
      src: string;
    }
  >,
): void {
  const lines = csvText.split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return;
  const h = lines[0]!.split(",").map((s) => s.trim());
  const iIsin = h.indexOf("ISIN");
  const iO = h.indexOf("OpnPric");
  const iH = h.indexOf("HghPric");
  const iL = h.indexOf("LwPric");
  const iC = h.indexOf("ClsPric");
  const iV = h.indexOf("TtlTradgVol");
  if (iIsin === -1 || iC === -1) return;

  for (let i = 1; i < lines.length; i++) {
    const c = lines[i]!.split(",");
    const isin = (c[iIsin] || "").trim().toUpperCase();
    const close = parseFloat(c[iC] || "0");
    if (!isin || !Number.isFinite(close) || close <= 0) continue;
    target.set(isin, {
      open:
        Math.round((parseFloat(c[iO] || String(close)) || close) * 100) / 100,
      high:
        Math.round((parseFloat(c[iH] || String(close)) || close) * 100) / 100,
      low:
        Math.round((parseFloat(c[iL] || String(close)) || close) * 100) / 100,
      close: Math.round(close * 100) / 100,
      vol: Math.max(0, Math.round(parseFloat(c[iV] || "0")) || 0),
      src,
    });
  }
}

async function main(): Promise<void> {
  const compRes = await pool.query<{
    id: number;
    isin: string;
    symbol: string;
    nse_symbol: string | null;
    bse_code: string | null;
  }>(
    `SELECT id, isin, symbol, nse_symbol, bse_code FROM companies ORDER BY market_cap DESC, id ASC`,
  );
  const idByIsin = new Map(
    compRes.rows.map((r) => [r.isin.toUpperCase(), r.id]),
  );
  console.log(`Loaded ${compRes.rows.length} companies for chart backfill.`);

  const nowIst = new Date(Date.now() + 5.5 * 3600 * 1000);
  let totalBhavRows = 0;

  // 1. Backfill 25 calendar days (~18 trading days) of official NSE+BSE Bhavcopies for ALL companies
  for (let dBack = 0; dBack <= 25; dBack++) {
    const d = new Date(nowIst.getTime() - dBack * 86400 * 1000);
    const ymd = d.toISOString().slice(0, 10).replace(/-/g, "");
    const iso = d.toISOString().slice(0, 10);

    const byIsin = new Map<
      string,
      {
        open: number;
        high: number;
        low: number;
        close: number;
        vol: number;
        src: string;
      }
    >();
    const [bRes, nRes] = await Promise.allSettled([
      fetch(
        `https://www.bseindia.com/download/BhavCopy/Equity/BhavCopy_BSE_CM_0_0_0_${ymd}_F_0000.CSV`,
        { headers: BSE_H },
      ),
      fetch(
        `https://nsearchives.nseindia.com/content/cm/BhavCopy_NSE_CM_0_0_0_${ymd}_F_0000.csv.zip`,
        { headers: NSE_H },
      ),
    ]);
    if (bRes.status === "fulfilled" && bRes.value.ok) {
      parseBhavRows(await bRes.value.text(), "BSE_BHAVCOPY", byIsin);
    }
    if (nRes.status === "fulfilled" && nRes.value.ok) {
      const csv = extractCsvFromZip(
        Buffer.from(await nRes.value.arrayBuffer()),
      );
      if (csv) parseBhavRows(csv, "NSE_BHAVCOPY", byIsin);
    }
    if (byIsin.size === 0) continue;

    const ids: number[] = [],
      opens: number[] = [],
      highs: number[] = [],
      lows: number[] = [],
      closes: number[] = [],
      vols: number[] = [],
      srcs: string[] = [];
    for (const [isin, row] of byIsin) {
      const id = idByIsin.get(isin);
      if (!id) continue;
      ids.push(id);
      opens.push(row.open);
      highs.push(row.high);
      lows.push(row.low);
      closes.push(row.close);
      vols.push(row.vol);
      srcs.push(row.src);
    }
    if (ids.length === 0) continue;

    const ins = await pool.query(
      `INSERT INTO price_history (company_id, date, open, high, low, close, volume, delivery_volume, delivery_percentage, source, as_of)
       SELECT u.id, $8::date, u.open, u.high, u.low, u.close, u.vol, 0, 0, u.src, $8::date
       FROM UNNEST($1::int[], $2::numeric[], $3::numeric[], $4::numeric[], $5::numeric[], $6::bigint[], $7::varchar[])
         AS u(id, open, high, low, close, vol, src)
       ON CONFLICT (company_id, date) DO NOTHING`,
      [ids, opens, highs, lows, closes, vols, srcs, iso],
    );
    totalBhavRows += ins.rowCount || 0;
  }
  console.log(
    `Phase 1 complete: inserted ${totalBhavRows} official Bhavcopy EOD rows across all companies.`,
  );

  // 2. Hydrate 1Y (247+ candles) for top 300 companies that have < 30 rows
  const countsRes = await pool.query<{ company_id: number; cnt: number }>(
    `SELECT company_id, COUNT(*)::int AS cnt FROM price_history GROUP BY company_id`,
  );
  const cntMap = new Map(countsRes.rows.map((r) => [r.company_id, r.cnt]));
  const need1Y = compRes.rows
    .filter((c) => (cntMap.get(c.id) || 0) < 30)
    .slice(0, 300);

  let hydrated1Y = 0;
  const CONC = 10;
  for (let i = 0; i < need1Y.length; i += CONC) {
    const chunk = need1Y.slice(i, i + CONC);
    const res = await Promise.all(
      chunk.map((c) =>
        hydrateCompanyPriceHistoryIfNeeded(c, cntMap.get(c.id) || 0),
      ),
    );
    hydrated1Y += res.filter(Boolean).length;
  }
  console.log(
    `Phase 2 complete: hydrated 1Y OHLCV for ${hydrated1Y} / ${need1Y.length} top companies.`,
  );

  const stats = await pool.query(
    `SELECT COUNT(*)::int AS total_rows, COUNT(DISTINCT company_id)::int AS companies, COUNT(DISTINCT date)::int AS dates FROM price_history`,
  );
  console.log("price_history totals:", JSON.stringify(stats.rows[0]));
  await pool.end();
}

main().catch((e) => {
  console.error("Fatal:", e);
  process.exit(1);
});
