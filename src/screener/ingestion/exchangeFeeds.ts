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
        `INSERT INTO bulk_block_deals (company_id, deal_date, client_name, deal_type, quantity, trade_price, value_cr, source, as_of)
         SELECT $1, $2::date, $3, $4, $5, $6, $7, 'NSE_BSE_BULK_DEALS', $2::date
         WHERE NOT EXISTS (
           SELECT 1 FROM bulk_block_deals
           WHERE company_id = $1 AND deal_date = $2::date AND client_name = $3 AND deal_type = $4 AND quantity = $5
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
      `INSERT INTO documents_and_filings (company_id, category, title, date, url, file_size_mb, source, as_of)
       SELECT $1, 'ANNOUNCEMENT', $2, $3::date, $4, $5, 'EXCHANGE_FILINGS', $3::date
       WHERE NOT EXISTS (
         SELECT 1 FROM documents_and_filings
         WHERE company_id = $1 AND date = $3::date AND title = $2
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
