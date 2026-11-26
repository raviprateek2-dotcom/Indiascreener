import { pool } from '../db/pool.js';

const NSE_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
  Accept: '*/*',
  Referer: 'https://www.nseindia.com/',
};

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

function parseNseDate(raw: string): string {
  // Converts "25-NOV-2026" -> "2026-11-25"
  const months: Record<string, string> = {
    JAN: '01', FEB: '02', MAR: '03', APR: '04', MAY: '05', JUN: '06',
    JUL: '07', AUG: '08', SEP: '09', OCT: '10', NOV: '11', DEC: '12',
  };
  const parts = raw.trim().toUpperCase().split('-');
  if (parts.length === 3 && months[parts[1]!]) {
    return `${parts[2]}-${months[parts[1]!]}-${parts[0]!.padStart(2, '0')}`;
  }
  return new Date().toISOString().slice(0, 10);
}

/**
 * Syncs live NSE Bulk & Block Deals CSVs into bulk_block_deals and updates dataset_freshness.
 */
export async function syncBulkAndBlockDeals(): Promise<{ inserted: number; asOf: string }> {
  const urls = [
    'https://nsearchives.nseindia.com/content/equities/bulk.csv',
    'https://nsearchives.nseindia.com/content/equities/block.csv',
  ];
  const compRes = await pool.query<{ id: number; symbol: string }>(`SELECT id, symbol FROM companies`);
  const bySymbol = new Map(compRes.rows.map((r) => [r.symbol.toUpperCase(), r.id]));

  let inserted = 0;
  let latestDate = new Date().toISOString().slice(0, 10);

  for (const url of urls) {
    const res = await fetch(url, { headers: NSE_HEADERS });
    if (!res.ok) continue;
    const text = await res.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]!);
      if (cols.length < 7) continue;
      const dealDate = parseNseDate(cols[0]!);
      latestDate = dealDate;
      const symbol = (cols[1] || '').toUpperCase();
      const companyId = bySymbol.get(symbol);
      if (!companyId) continue;

      const clientName = (cols[3] || 'Institutional Client').slice(0, 250);
      const dealType = (cols[4] || '').toUpperCase().includes('SELL') ? 'SELL' : 'BUY';
      const quantity = Math.round(parseFloat((cols[5] || '0').replace(/,/g, ''))) || 0;
      const price = Math.round((parseFloat((cols[6] || '0').replace(/,/g, '')) || 0) * 100) / 100;
      const valueCr = Math.round(((quantity * price) / 1e7) * 100) / 100;
      if (quantity <= 0 || price <= 0) continue;

      const ins = await pool.query(
        `WITH vals(company_id, deal_date, client_name, deal_type, quantity, trade_price, value_cr) AS (
           SELECT $1::int, $2::date, $3::text, $4::text, $5::bigint, $6::float8, $7::float8
         )
         INSERT INTO bulk_block_deals (company_id, deal_date, client_name, deal_type, quantity, trade_price, value_cr, source, as_of)
         SELECT v.company_id, v.deal_date, v.client_name, v.deal_type, v.quantity, v.trade_price, v.value_cr, 'NSE_BSE_BULK_DEALS', v.deal_date
         FROM vals v
         WHERE NOT EXISTS (
           SELECT 1 FROM bulk_block_deals b
           WHERE b.company_id = v.company_id AND b.deal_date = v.deal_date AND b.client_name = v.client_name AND b.deal_type = v.deal_type AND b.quantity = v.quantity
         )`,
        [companyId, dealDate, clientName, dealType, quantity, price, valueCr]
      );
      inserted += ins.rowCount || 0;
    }
  }

  await pool.query(
    `INSERT INTO dataset_freshness (dataset_key, source, as_of, last_updated, status, row_count)
     VALUES ('bulk_deals', 'NSE_BSE_BULK_DEALS', $1::date, CURRENT_TIMESTAMP, 'FRESH', $2)
     ON CONFLICT (dataset_key) DO UPDATE SET
       source = EXCLUDED.source,
       as_of = EXCLUDED.as_of,
       last_updated = CURRENT_TIMESTAMP,
       status = 'FRESH',
       row_count = EXCLUDED.row_count`,
    [latestDate, inserted]
  );

  return { inserted, asOf: latestDate };
}

interface NseAnnouncementItem {
  symbol?: string;
  sm_isin?: string;
  desc?: string;
  attchmntFile?: string;
  fileSize?: string;
  sort_date?: string;
}

/**
 * Syncs live NSE Corporate Announcements into documents_and_filings and updates dataset_freshness.
 */
export async function syncCorporateAnnouncements(): Promise<{ inserted: number; asOf: string }> {
  const res = await fetch('https://www.nseindia.com/api/corporate-announcements?index=equities', {
    headers: { ...NSE_HEADERS, Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`NSE announcements returned HTTP ${res.status}`);
  }
  const items = (await res.json()) as NseAnnouncementItem[];
  const compRes = await pool.query<{ id: number; symbol: string; isin: string }>(`SELECT id, symbol, isin FROM companies`);
  const bySymbol = new Map(compRes.rows.map((r) => [r.symbol.toUpperCase(), r.id]));
  const byIsin = new Map(compRes.rows.filter((r) => r.isin).map((r) => [r.isin.toUpperCase(), r.id]));

  let inserted = 0;
  let latestDate = new Date().toISOString().slice(0, 10);

  for (const item of items) {
    const sym = (item.symbol || '').trim().toUpperCase();
    const isin = (item.sm_isin || '').trim().toUpperCase();
    const companyId = bySymbol.get(sym) ?? byIsin.get(isin);
    if (!companyId) continue;

    const annDate = (item.sort_date || '').slice(0, 10) || latestDate;
    latestDate = annDate;
    const title = (item.desc || 'Exchange Announcement').slice(0, 250);
    const url = item.attchmntFile || 'https://www.nseindia.com/companies-listing/corporate-filings-announcements';
    const sizeMatch = (item.fileSize || '').match(/([\d.]+)/);
    const sizeMb = sizeMatch ? parseFloat(sizeMatch[1]!) : 0;

    const ins = await pool.query(
      `WITH vals(company_id, title, ann_date, url, size_mb) AS (
         SELECT $1::int, $2::text, $3::date, $4::text, $5::float8
       )
       INSERT INTO documents_and_filings (company_id, category, title, date, url, file_size_mb, source, as_of)
       SELECT v.company_id, 'ANNOUNCEMENT', v.title, v.ann_date, v.url, v.size_mb, 'EXCHANGE_FILINGS', v.ann_date
       FROM vals v
       WHERE NOT EXISTS (
         SELECT 1 FROM documents_and_filings d
         WHERE d.company_id = v.company_id AND d.date = v.ann_date AND d.title = v.title
       )`,
      [companyId, title, annDate, url, sizeMb]
    );
    inserted += ins.rowCount || 0;
  }

  await pool.query(
    `INSERT INTO dataset_freshness (dataset_key, source, as_of, last_updated, status, row_count)
     VALUES ('announcements', 'EXCHANGE_FILINGS', $1::date, CURRENT_TIMESTAMP, 'FRESH', $2)
     ON CONFLICT (dataset_key) DO UPDATE SET
       source = EXCLUDED.source,
       as_of = EXCLUDED.as_of,
       last_updated = CURRENT_TIMESTAMP,
       status = 'FRESH',
       row_count = EXCLUDED.row_count`,
    [latestDate, inserted]
  );

  return { inserted, asOf: latestDate };
}

interface NseShareholdingItem {
  symbol?: string;
  isin?: string;
  date?: string;
  pr_and_prgrp?: string;
  public_val?: string;
}

/**
 * Syncs live NSE Shareholding Patterns master feed into shareholding_patterns and updates dataset_freshness.
 */
export async function syncShareholdingPatterns(): Promise<{ updated: number; asOf: string }> {
  const res = await fetch('https://www.nseindia.com/api/corporate-share-holdings-master?index=equities', {
    headers: { ...NSE_HEADERS, Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`NSE shareholding master returned HTTP ${res.status}`);
  }
  const items = (await res.json()) as NseShareholdingItem[];
  const compRes = await pool.query<{ id: number; symbol: string; isin: string }>(`SELECT id, symbol, isin FROM companies`);
  const bySymbol = new Map(compRes.rows.map((r) => [r.symbol.toUpperCase(), r.id]));
  const byIsin = new Map(compRes.rows.filter((r) => r.isin).map((r) => [r.isin.toUpperCase(), r.id]));

  let updated = 0;
  let latestQuarter = '2026-09-30';

  for (const item of items) {
    const sym = (item.symbol || '').trim().toUpperCase();
    const isin = (item.isin || '').trim().toUpperCase();
    const companyId = bySymbol.get(sym) ?? byIsin.get(isin);
    if (!companyId || !item.date) continue;

    const quarterEnd = parseNseDate(item.date);
    if (quarterEnd > latestQuarter) latestQuarter = quarterEnd;
    const parts = item.date.trim().split('-');
    const qName = parts.length === 3 ? `${parts[1]!.charAt(0).toUpperCase()}${parts[1]!.slice(1).toLowerCase()} ${parts[2]}` : quarterEnd;
    const promoter = Math.round((parseFloat(item.pr_and_prgrp || '0') || 0) * 100) / 100;
    const pub = Math.round((parseFloat(item.public_val || '0') || 0) * 100) / 100;

    await pool.query(
      `INSERT INTO shareholding_patterns (company_id, quarter_end, quarter_name, promoter_holding, public_holding, source, as_of)
       VALUES ($1, $2::date, $3, $4, $5, 'NSE_SHP', $2::date)
       ON CONFLICT (company_id, quarter_end) DO UPDATE SET
         promoter_holding = EXCLUDED.promoter_holding,
         public_holding = EXCLUDED.public_holding,
         source = 'NSE_SHP',
         as_of = EXCLUDED.as_of`,
      [companyId, quarterEnd, qName, promoter, pub]
    );
    updated++;
  }

  await pool.query(
    `INSERT INTO dataset_freshness (dataset_key, source, as_of, last_updated, status, row_count)
     VALUES ('shareholding', 'NSE_SHP', $1::date, CURRENT_TIMESTAMP, 'FRESH', $2)
     ON CONFLICT (dataset_key) DO UPDATE SET
       source = EXCLUDED.source,
       as_of = EXCLUDED.as_of,
       last_updated = CURRENT_TIMESTAMP,
       status = 'FRESH',
       row_count = EXCLUDED.row_count`,
    [latestQuarter, updated]
  );

  return { updated, asOf: latestQuarter };
}
