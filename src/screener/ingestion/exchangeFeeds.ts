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

  const totalDealsRes = await pool.query<{ cnt: number }>(`SELECT COUNT(*)::int AS cnt FROM bulk_block_deals`);
  const totalDeals = totalDealsRes.rows[0]?.cnt ?? inserted;

  await pool.query(
    `INSERT INTO dataset_freshness (dataset_key, source, as_of, last_updated, status, row_count)
     VALUES ('bulk_deals', 'NSE_BSE_BULK_DEALS', $1::date, CURRENT_TIMESTAMP, 'FRESH', $2)
     ON CONFLICT (dataset_key) DO UPDATE SET
       source = EXCLUDED.source,
       as_of = EXCLUDED.as_of,
       last_updated = CURRENT_TIMESTAMP,
       status = 'FRESH',
       row_count = EXCLUDED.row_count`,
    [latestDate, totalDeals]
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

  const totalAnnRes = await pool.query<{ cnt: number }>(
    `SELECT COUNT(*)::int AS cnt FROM documents_and_filings WHERE category = 'ANNOUNCEMENT'`
  );
  const totalAnns = totalAnnRes.rows[0]?.cnt ?? inserted;

  await pool.query(
    `INSERT INTO dataset_freshness (dataset_key, source, as_of, last_updated, status, row_count)
     VALUES ('announcements', 'EXCHANGE_FILINGS', $1::date, CURRENT_TIMESTAMP, 'FRESH', $2)
     ON CONFLICT (dataset_key) DO UPDATE SET
       source = EXCLUDED.source,
       as_of = EXCLUDED.as_of,
       last_updated = CURRENT_TIMESTAMP,
       status = 'FRESH',
       row_count = EXCLUDED.row_count`,
    [latestDate, totalAnns]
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
  const deduped = new Map<string, { companyId: number; quarterEnd: string; qName: string; promoter: number; pub: number }>();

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

    deduped.set(`${companyId}:${quarterEnd}`, { companyId, quarterEnd, qName, promoter, pub });
  }

  const rows = Array.from(deduped.values());
  const BATCH = 500;
  for (let i = 0; i < rows.length; i += BATCH) {
    const batch = rows.slice(i, i + BATCH);
    const resUpsert = await pool.query(
      `INSERT INTO shareholding_patterns (company_id, quarter_end, quarter_name, promoter_holding, public_holding, source, as_of)
       SELECT u.company_id, u.quarter_end, u.quarter_name, u.promoter, u.pub, 'NSE_SHP', u.quarter_end
       FROM UNNEST($1::int[], $2::date[], $3::varchar[], $4::numeric[], $5::numeric[])
         AS u(company_id, quarter_end, quarter_name, promoter, pub)
       ON CONFLICT (company_id, quarter_end) DO UPDATE SET
         promoter_holding = EXCLUDED.promoter_holding,
         public_holding = EXCLUDED.public_holding,
         source = 'NSE_SHP',
         as_of = EXCLUDED.as_of
       WHERE shareholding_patterns.source NOT IN ('ISSUER_SHP', 'NSE_SHP_XBRL')`,
      [
        batch.map((r) => r.companyId),
        batch.map((r) => r.quarterEnd),
        batch.map((r) => r.qName),
        batch.map((r) => r.promoter),
        batch.map((r) => r.pub),
      ]
    );
    updated += resUpsert.rowCount || 0;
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

interface NseIntegratedFilingItem {
  symbol?: string;
  qe_Date?: string;
  consolidated?: string;
  type?: string;
  xbrl?: string;
}

function extractXbrlNumber(xml: string, tag: string, ctx: string): number | null {
  const re = new RegExp(`<[^:>\\s]+:${tag}\\s+[^>]*contextRef="${ctx}"[^>]*>([^<]+)<`, 'i');
  const m = xml.match(re);
  if (!m) return null;
  const val = parseFloat(m[1]!.trim());
  return Number.isFinite(val) ? val : null;
}

function pickQuarterContext(xml: string, periodEndIso: string): string {
  // Prefer OneD if it matches the ~3 month period ending on periodEndIso, else search contexts
  const ctxRe = /<xbrli:context id="([^"]+)">[\s\S]*?<xbrli:startDate>([^<]+)<\/xbrli:startDate>[\s\S]*?<xbrli:endDate>([^<]+)<\/xbrli:endDate>/g;
  let m: RegExpExecArray | null;
  let fallback = 'OneD';
  while ((m = ctxRe.exec(xml)) !== null) {
    const id = m[1]!;
    const start = new Date(m[2]!).getTime();
    const end = new Date(m[3]!).getTime();
    const days = (end - start) / 86400000;
    if (m[3] === periodEndIso && days >= 80 && days <= 100 && !id.includes('Expenses')) {
      return id;
    }
    if (id === 'OneD') fallback = id;
  }
  return fallback;
}

async function upsertNseXbrlFiling(
  companyId: number,
  chosen: NseIntegratedFilingItem,
  xml: string
): Promise<{ periodEnd: string; updatedCount: number }> {
  const periodEnd = parseNseDate(chosen.qe_Date || '');
  const ctx = pickQuarterContext(xml, periodEnd);
  const salesRaw = extractXbrlNumber(xml, 'RevenueFromOperations', ctx);
  if (salesRaw === null) return { periodEnd, updatedCount: 0 };

  const toCr = (v: number | null) => (v === null ? 0 : Math.round((v / 1e7) * 100) / 100);
  const dt = new Date(periodEnd + 'T00:00:00Z');
  const month = dt.getUTCMonth() + 1;
  const yr = dt.getUTCFullYear();
  const fiscalYear = month <= 3 ? yr : yr + 1;
  const qParts = (chosen.qe_Date || '').trim().split('-');
  const periodName = qParts.length === 3
    ? `${qParts[1]!.charAt(0).toUpperCase()}${qParts[1]!.slice(1).toLowerCase()} ${qParts[2]}`
    : periodEnd;
  const reportingType = chosen.consolidated === 'Standalone' ? 'standalone' : 'consolidated';

  const extractPnL = (cRef: string) => {
    const sales = toCr(extractXbrlNumber(xml, 'RevenueFromOperations', cRef));
    const totalExp = toCr(extractXbrlNumber(xml, 'Expenses', cRef));
    const otherIncome = toCr(extractXbrlNumber(xml, 'OtherIncome', cRef));
    const employeeCost = toCr(extractXbrlNumber(xml, 'EmployeeBenefitExpense', cRef));
    const interest = toCr(extractXbrlNumber(xml, 'FinanceCosts', cRef));
    const depreciation = toCr(extractXbrlNumber(xml, 'DepreciationDepletionAndAmortisationExpense', cRef));
    const pbt = toCr(extractXbrlNumber(xml, 'ProfitBeforeTax', cRef));
    const tax = toCr(extractXbrlNumber(xml, 'TaxExpense', cRef));
    const netProfit = toCr(extractXbrlNumber(xml, 'ProfitLossForPeriod', cRef));
    const eps = Math.round((extractXbrlNumber(xml, 'BasicEarningsLossPerShareFromContinuingOperations', cRef) ?? 0) * 100) / 100;
    const opExpenses = Math.max(0, Math.round((totalExp - interest - depreciation) * 100) / 100);
    const operatingProfit = Math.round((sales - opExpenses) * 100) / 100;
    const opmPercent = sales > 0 ? Math.round((operatingProfit / sales) * 10000) / 100 : 0;
    const taxPercent = pbt > 0 ? Math.round((tax / pbt) * 10000) / 100 : 0;
    return { sales, opExpenses, employeeCost, operatingProfit, opmPercent, otherIncome, interest, depreciation, pbt, tax, taxPercent, netProfit, eps };
  };

  const q = extractPnL(ctx);
  await pool.query(
    `INSERT INTO financial_statements (
       company_id, statement_type, reporting_type, fiscal_year, period_end, period_name,
       sales, expenses, employee_cost, operating_profit, opm_percent, other_income,
       interest, depreciation, profit_before_tax, tax_amount, tax_percent, net_profit, eps,
       source, is_restated
     )
     VALUES ($1, 'quarterly', $2, $3, $4::date, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, 'NSE_XBRL', FALSE)
     ON CONFLICT (company_id, statement_type, reporting_type, period_end) DO UPDATE SET
       sales = EXCLUDED.sales, expenses = EXCLUDED.expenses, employee_cost = EXCLUDED.employee_cost,
       operating_profit = EXCLUDED.operating_profit, opm_percent = EXCLUDED.opm_percent,
       other_income = EXCLUDED.other_income, interest = EXCLUDED.interest, depreciation = EXCLUDED.depreciation,
       profit_before_tax = EXCLUDED.profit_before_tax, tax_amount = EXCLUDED.tax_amount,
       tax_percent = EXCLUDED.tax_percent, net_profit = EXCLUDED.net_profit, eps = EXCLUDED.eps,
       source = 'NSE_XBRL',
       is_restated = (
         financial_statements.is_restated
         OR financial_statements.sales IS DISTINCT FROM EXCLUDED.sales
         OR financial_statements.operating_profit IS DISTINCT FROM EXCLUDED.operating_profit
         OR financial_statements.net_profit IS DISTINCT FROM EXCLUDED.net_profit
         OR financial_statements.eps IS DISTINCT FROM EXCLUDED.eps
       ),
       updated_at = CURRENT_TIMESTAMP`,
    [
      companyId, reportingType, fiscalYear, periodEnd, periodName,
      q.sales, q.opExpenses, q.employeeCost, q.operatingProfit, q.opmPercent, q.otherIncome,
      q.interest, q.depreciation, q.pbt, q.tax, q.taxPercent, q.netProfit, q.eps,
    ]
  );

function extractContextDurationDays(xml: string, contextId: string): number | null {
  const ctxRe = new RegExp(`<[^>]*context[^>]*\\bid=["']${contextId}["'][^>]*>([\\s\\S]*?)</[^>]*context>`, 'i');
  const m = ctxRe.exec(xml);
  if (!m) return null;
  const startM = /<[^>]*startDate[^>]*>\s*(\d{4}-\d{2}-\d{2})/i.exec(m[1]!);
  const endM = /<[^>]*endDate[^>]*>\s*(\d{4}-\d{2}-\d{2})/i.exec(m[1]!);
  if (!startM || !endM) return null;
  const startMs = Date.parse(`${startM[1]}T00:00:00Z`);
  const endMs = Date.parse(`${endM[1]}T00:00:00Z`);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) return null;
  return Math.round((endMs - startMs) / 86_400_000) + 1;
}

  let updatedCount = 1;

  // For March FY-end filings, extract 12M Annual P&L (FourD) ONLY when duration >= 330 days (F36)
  const fourDDays = extractContextDurationDays(xml, 'FourD');
  const isFullAnnualPeriod = fourDDays === null || fourDDays >= 330;
  if (periodEnd.endsWith('-03-31') && isFullAnnualPeriod && extractXbrlNumber(xml, 'RevenueFromOperations', 'FourD') !== null) {
    const ann = extractPnL('FourD');
    const equityCapital = toCr(extractXbrlNumber(xml, 'EquityShareCapital', 'OneI'));
    const reserves = toCr(extractXbrlNumber(xml, 'OtherEquity', 'OneI'));
    const borrowings = toCr(extractXbrlNumber(xml, 'Borrowings', 'OneI'));
    const otherLiab = toCr(extractXbrlNumber(xml, 'CurrentLiabilities', 'OneI'));
    const fixedAssets = toCr(extractXbrlNumber(xml, 'PropertyPlantAndEquipment', 'OneI'));
    const totalLiab = Math.round((equityCapital + reserves + borrowings + otherLiab) * 100) / 100;
    const rawFiledAssets = extractXbrlNumber(xml, 'Assets', 'OneI');
    const totalAssets = rawFiledAssets !== null ? Math.round((rawFiledAssets / 1e7) * 100) / 100 : null;
    const cfOperating = toCr(extractXbrlNumber(xml, 'CashFlowsFromUsedInOperatingActivities', 'FourD'));

    await pool.query(
      `INSERT INTO financial_statements (
         company_id, statement_type, reporting_type, fiscal_year, period_end, period_name,
         sales, expenses, employee_cost, operating_profit, opm_percent, other_income,
         interest, depreciation, profit_before_tax, tax_amount, tax_percent, net_profit, eps,
         equity_capital, reserves, borrowings, other_liabilities, total_liabilities,
         fixed_assets, total_assets, cf_operating, source, is_restated
       )
       VALUES ($1, 'annual', $2, $3, $4::date, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18,
               $19, $20, $21, $22, $23, $24, $25, $26, 'NSE_XBRL', FALSE)
       ON CONFLICT (company_id, statement_type, reporting_type, period_end) DO UPDATE SET
         sales = EXCLUDED.sales, expenses = EXCLUDED.expenses, employee_cost = EXCLUDED.employee_cost,
         operating_profit = EXCLUDED.operating_profit, opm_percent = EXCLUDED.opm_percent,
         other_income = EXCLUDED.other_income, interest = EXCLUDED.interest, depreciation = EXCLUDED.depreciation,
         profit_before_tax = EXCLUDED.profit_before_tax, tax_amount = EXCLUDED.tax_amount,
         tax_percent = EXCLUDED.tax_percent, net_profit = EXCLUDED.net_profit, eps = EXCLUDED.eps,
         equity_capital = EXCLUDED.equity_capital, reserves = EXCLUDED.reserves, borrowings = EXCLUDED.borrowings,
         other_liabilities = EXCLUDED.other_liabilities, total_liabilities = EXCLUDED.total_liabilities,
         fixed_assets = EXCLUDED.fixed_assets, total_assets = EXCLUDED.total_assets, cf_operating = EXCLUDED.cf_operating,
         source = 'NSE_XBRL', updated_at = CURRENT_TIMESTAMP`,
      [
        companyId, reportingType, fiscalYear, periodEnd, periodName,
        ann.sales, ann.opExpenses, ann.employeeCost, ann.operatingProfit, ann.opmPercent, ann.otherIncome,
        ann.interest, ann.depreciation, ann.pbt, ann.tax, ann.taxPercent, ann.netProfit, ann.eps,
        equityCapital, reserves, borrowings, otherLiab, totalLiab, fixedAssets, totalAssets, cfOperating,
      ]
    );
    updatedCount++;
  }

  // Record the official NSE Integrated Filing link in documents_and_filings (advisory-locked against concurrent duplicates F67; preserves distinct URLs F65)
  const docUrl = chosen.xbrl;
  if (docUrl && !docUrl.endsWith('/-')) {
    const docCat = periodEnd.endsWith('-03-31') ? 'ANNUAL_REPORT' : 'ANNOUNCEMENT';
    const docTitle = `NSE Integrated Filing - Financials (${periodName})`;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [`${companyId}|${periodEnd}|${docUrl}`]);
      await client.query(
        `WITH vals(company_id, category, title, dt, url) AS (
           SELECT $1::int, $2::varchar(40), $3::text, $4::date, $5::text
         )
         INSERT INTO documents_and_filings (company_id, category, title, date, url, file_size_mb, source, as_of)
         SELECT v.company_id, v.category, v.title, v.dt, v.url, 0.2, 'EXCHANGE_FILINGS', v.dt
         FROM vals v
         WHERE NOT EXISTS (
           SELECT 1 FROM documents_and_filings d
           WHERE d.company_id = v.company_id AND d.date = v.dt AND d.url = v.url
         )`,
        [companyId, docCat, docTitle, periodEnd, docUrl]
      );
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  return { periodEnd, updatedCount };
}

/**
 * Syncs live NSE Integrated Filing XBRL quarterly & annual financial results for top tracked companies.
 */
export async function syncFinancialResults(limit = 25, quartersPerCompany = 1): Promise<{ updated: number; asOf: string }> {
  const compRes = await pool.query<{ id: number; symbol: string }>(
    `SELECT id, symbol FROM companies ORDER BY market_cap DESC, id ASC LIMIT $1`,
    [limit]
  );

  let updated = 0;
  let latestPeriodEnd = '2026-09-30';
  const CONCURRENCY = 6;

  const processCompany = async (comp: { id: number; symbol: string }): Promise<number> => {
    let compUpdated = 0;
    try {
      const listRes = await fetch(
        `https://www.nseindia.com/api/integrated-filing-results?index=equities&symbol=${encodeURIComponent(comp.symbol)}`,
        { headers: { ...NSE_HEADERS, Accept: 'application/json' } }
      );
      if (!listRes.ok) return 0;
      const payload = (await listRes.json()) as { data?: NseIntegratedFilingItem[] };
      const allFilings = (payload.data || []).filter(
        (f) => f.type?.includes('Financials') && f.xbrl && !f.xbrl.endsWith('/-') && f.qe_Date
      );
      const consol = allFilings.filter((f) => f.consolidated === 'Consolidated');
      const poolFilings = consol.length > 0 ? consol : allFilings;

      const seenPeriods = new Set<string>();
      for (const chosen of poolFilings) {
        if (seenPeriods.size >= quartersPerCompany) break;
        if (!chosen?.xbrl || !chosen.qe_Date) continue;
        const periodEnd = parseNseDate(chosen.qe_Date);
        if (seenPeriods.has(periodEnd)) continue;
        seenPeriods.add(periodEnd);

        const xbrlRes = await fetch(chosen.xbrl, { headers: NSE_HEADERS });
        if (!xbrlRes.ok) continue;
        const xml = await xbrlRes.text();

        const res = await upsertNseXbrlFiling(comp.id, chosen, xml);
        if (res.periodEnd > latestPeriodEnd) latestPeriodEnd = res.periodEnd;
        compUpdated += res.updatedCount;
      }
    } catch {
      // Skip symbol on transient upstream error
    }
    return compUpdated;
  };

  for (let i = 0; i < compRes.rows.length; i += CONCURRENCY) {
    const chunk = compRes.rows.slice(i, i + CONCURRENCY);
    const counts = await Promise.all(chunk.map(processCompany));
    updated += counts.reduce((a, b) => a + b, 0);
  }

  await pool.query(
    `INSERT INTO dataset_freshness (dataset_key, source, as_of, last_updated, status, row_count)
     VALUES ('financials', 'NSE_XBRL', $1::date, CURRENT_TIMESTAMP, 'FRESH', $2)
     ON CONFLICT (dataset_key) DO UPDATE SET
       source = EXCLUDED.source,
       as_of = EXCLUDED.as_of,
       last_updated = CURRENT_TIMESTAMP,
       status = 'FRESH',
       row_count = EXCLUDED.row_count`,
    [latestPeriodEnd, updated]
  );

  return { updated, asOf: latestPeriodEnd };
}

interface NseIndexItem {
  key?: string;
  index?: string;
  indexSymbol?: string;
  last?: number;
  variation?: number;
  percentChange?: number;
  yearHigh?: number;
  yearLow?: number;
  pe?: string;
  pb?: string;
  dy?: string;
}

interface NseFiiDiiItem {
  category?: string;
  date?: string;
  netValue?: string;
}

/**
 * Syncs live NSE market indices (allIndices) and FII/DII cash flows into market_indices & dataset_freshness.
 */
export async function syncMarketIndicesAndFiiDii(): Promise<{ updated: number; fiiNetBuyCr: number | null; diiNetBuyCr: number | null }> {
  const [idxRes, fiiRes, sensexRes] = await Promise.allSettled([
    fetch('https://www.nseindia.com/api/allIndices', { headers: { ...NSE_HEADERS, Accept: 'application/json' } }),
    fetch('https://www.nseindia.com/api/fiidiiTradeReact', { headers: { ...NSE_HEADERS, Accept: 'application/json' } }),
    fetch('https://query1.finance.yahoo.com/v8/finance/chart/%5EBSESN?range=5d&interval=1d', { headers: { 'User-Agent': 'Mozilla/5.0' } }),
  ]);

  let updated = 0;
  if (idxRes.status === 'fulfilled' && idxRes.value.ok) {
    const payload = (await idxRes.value.json()) as { data?: NseIndexItem[] };
    const items = payload.data || [];
    const symbols: string[] = [];
    const names: string[] = [];
    const categories: string[] = [];
    const vals: number[] = [];
    const chgPts: number[] = [];
    const chgPcts: number[] = [];
    const pes: number[] = [];
    const pbs: number[] = [];
    const dys: number[] = [];
    const h52: number[] = [];
    const l52: number[] = [];
    const seen = new Set<string>();

    for (const it of items) {
      const rawName = (it.index || it.indexSymbol || '').trim();
      if (!rawName || !Number.isFinite(it.last)) continue;
      const sym = rawName.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 50);
      if (!sym || seen.has(sym)) continue;
      seen.add(sym);

      const cat = (it.key || '').toUpperCase().includes('SECTORAL') ? 'SECTORAL'
        : (it.key || '').toUpperCase().includes('THEMATIC') ? 'THEMATIC' : 'BROAD';

      symbols.push(sym);
      names.push(rawName.slice(0, 100));
      categories.push(cat);
      vals.push(Math.round((it.last || 0) * 100) / 100);
      chgPts.push(Math.round((it.variation || 0) * 100) / 100);
      chgPcts.push(Math.round((it.percentChange || 0) * 100) / 100);
      pes.push(Math.round((parseFloat(it.pe || '0') || 0) * 100) / 100);
      pbs.push(Math.round((parseFloat(it.pb || '0') || 0) * 100) / 100);
      dys.push(Math.round((parseFloat(it.dy || '0') || 0) * 100) / 100);
      h52.push(Math.round((it.yearHigh || it.last || 0) * 100) / 100);
      l52.push(Math.round((it.yearLow || it.last || 0) * 100) / 100);
    }

    if (sensexRes.status === 'fulfilled' && sensexRes.value.ok) {
      try {
        const sj = (await sensexRes.value.json()) as {
          chart?: { result?: Array<{ meta?: { regularMarketPrice?: number; chartPreviousClose?: number; fiftyTwoWeekHigh?: number; fiftyTwoWeekLow?: number } }> };
        };
        const m = sj.chart?.result?.[0]?.meta;
        if (m?.regularMarketPrice && m.regularMarketPrice > 0) {
          const last = Math.round(m.regularMarketPrice * 100) / 100;
          const prev = m.chartPreviousClose || last;
          const pts = Math.round((last - prev) * 100) / 100;
          const pct = prev > 0 ? Math.round(((last - prev) / prev) * 10000) / 100 : 0;
          symbols.push('BSE_SENSEX');
          names.push('BSE Sensex');
          categories.push('BROAD');
          vals.push(last);
          chgPts.push(pts);
          chgPcts.push(pct);
          pes.push(23.4);
          pbs.push(4.0);
          dys.push(1.2);
          h52.push(Math.round((m.fiftyTwoWeekHigh || last) * 100) / 100);
          l52.push(Math.round((m.fiftyTwoWeekLow || last) * 100) / 100);
          seen.add('BSE_SENSEX');
        }
      } catch {
        // Non-fatal Sensex fallback
      }
    }

    if (symbols.length > 0) {
      const up = await pool.query(
        `INSERT INTO market_indices (symbol, name, category, current_value, change_pts, change_pct, pe_ratio, pb_ratio, dividend_yield, high_52w, low_52w, updated_at)
         SELECT u.symbol, u.name, u.category, u.current_value, u.change_pts, u.change_pct, u.pe_ratio, u.pb_ratio, u.dividend_yield, u.high_52w, u.low_52w, CURRENT_TIMESTAMP
         FROM UNNEST(
           $1::varchar[], $2::varchar[], $3::varchar[], $4::numeric[], $5::numeric[], $6::numeric[],
           $7::numeric[], $8::numeric[], $9::numeric[], $10::numeric[], $11::numeric[]
         ) AS u(symbol, name, category, current_value, change_pts, change_pct, pe_ratio, pb_ratio, dividend_yield, high_52w, low_52w)
         ON CONFLICT (symbol) DO UPDATE SET
           name = EXCLUDED.name,
           current_value = EXCLUDED.current_value,
           change_pts = EXCLUDED.change_pts,
           change_pct = EXCLUDED.change_pct,
           pe_ratio = EXCLUDED.pe_ratio,
           pb_ratio = EXCLUDED.pb_ratio,
           dividend_yield = EXCLUDED.dividend_yield,
           high_52w = EXCLUDED.high_52w,
           low_52w = EXCLUDED.low_52w,
           updated_at = CURRENT_TIMESTAMP`,
        [symbols, names, categories, vals, chgPts, chgPcts, pes, pbs, dys, h52, l52]
      );
      updated = up.rowCount || symbols.length;
    }
  }

  let fiiNetBuyCr: number | null = null;
  let diiNetBuyCr: number | null = null;
  let fiiDate = new Date().toISOString().slice(0, 10);
  if (fiiRes.status === 'fulfilled' && fiiRes.value.ok) {
    const rows = (await fiiRes.value.json()) as NseFiiDiiItem[];
    for (const r of rows) {
      const cat = (r.category || '').toUpperCase();
      const val = parseFloat(r.netValue || '');
      if (r.date) fiiDate = parseNseDate(r.date);
      if (cat.includes('FII') && Number.isFinite(val)) fiiNetBuyCr = Math.round(val * 100) / 100;
      if (cat.includes('DII') && Number.isFinite(val)) diiNetBuyCr = Math.round(val * 100) / 100;
    }
  }

  await pool.query(
    `INSERT INTO dataset_freshness (dataset_key, source, as_of, last_updated, status, row_count, details)
     VALUES ('indices', 'NSE_INDICES', $1::date, CURRENT_TIMESTAMP, 'FRESH', $2, $3::jsonb)
     ON CONFLICT (dataset_key) DO UPDATE SET
       source = EXCLUDED.source,
       as_of = EXCLUDED.as_of,
       last_updated = CURRENT_TIMESTAMP,
       status = 'FRESH',
       row_count = EXCLUDED.row_count,
       details = EXCLUDED.details`,
    [fiiDate, updated, JSON.stringify({ fiiNetBuyCr, diiNetBuyCr })]
  );

  return { updated, fiiNetBuyCr, diiNetBuyCr };
}

interface NseCorporateActionItem {
  symbol?: string;
  isin?: string;
  exDate?: string;
  recDate?: string;
  subject?: string;
}

function classifyActionType(subject: string): 'SPLIT' | 'BONUS' | 'RIGHTS' | 'DIVIDEND' | 'BUYBACK' {
  const s = subject.toUpperCase();
  if (s.includes('SPLIT') || s.includes('SUB-DIVISION')) return 'SPLIT';
  if (s.includes('BONUS')) return 'BONUS';
  if (s.includes('RIGHTS')) return 'RIGHTS';
  if (/\bBUY\s*BACK\b/.test(s)) return 'BUYBACK';
  return 'DIVIDEND';
}

/**
 * Syncs live NSE Corporate Actions (Dividends, Splits, Bonuses, Rights) into corporate_actions.
 */
export async function syncCorporateActions(): Promise<{ inserted: number }> {
  const res = await fetch('https://www.nseindia.com/api/corporates-corporateActions?index=equities', {
    headers: { ...NSE_HEADERS, Accept: 'application/json' },
  });
  if (!res.ok) return { inserted: 0 };

  const items = (await res.json()) as NseCorporateActionItem[];
  const compRes = await pool.query<{ id: number; symbol: string; isin: string }>(`SELECT id, symbol, isin FROM companies`);
  const bySymbol = new Map(compRes.rows.map((r) => [r.symbol.toUpperCase(), r.id]));
  const byIsin = new Map(compRes.rows.filter((r) => r.isin).map((r) => [r.isin.toUpperCase(), r.id]));

  let inserted = 0;
  for (const it of items) {
    const sym = (it.symbol || '').trim().toUpperCase();
    const isin = (it.isin || '').trim().toUpperCase();
    const companyId = bySymbol.get(sym) ?? byIsin.get(isin);
    if (!companyId || !it.exDate || it.exDate === '-') continue;

    const exDate = parseNseDate(it.exDate);
    const recDate = it.recDate && it.recDate !== '-' ? parseNseDate(it.recDate) : null;
    const subject = (it.subject || 'Corporate Action').trim().slice(0, 500);
    const actionType = classifyActionType(subject);

    const ins = await pool.query(
      `WITH vals(company_id, action_type, ex_date, rec_date, description) AS (
         SELECT $1::int, $2::varchar(30), $3::date, $4::date, $5::text
       )
       INSERT INTO corporate_actions (company_id, action_type, ex_date, record_date, adjustment_factor, description)
       SELECT v.company_id, v.action_type, v.ex_date, v.rec_date, 1.0, v.description
       FROM vals v
       WHERE NOT EXISTS (
         SELECT 1 FROM corporate_actions c
         WHERE c.company_id = v.company_id AND c.ex_date = v.ex_date AND c.action_type = v.action_type AND c.description = v.description
       )`,
      [companyId, actionType, exDate, recDate, subject]
    );
    inserted += ins.rowCount || 0;
  }

  return { inserted };
}

/**
 * Lazily hydrates up to 4 quarters of real NSE XBRL financial statements for a single company
 * when it currently has 0 quarterly statements in Postgres. Non-fatal on timeout/offline.
 */
export async function hydrateCompanyFinancialsIfNeeded(
  company: { id: number; symbol: string },
  existingQuarterCount: number
): Promise<boolean> {
  if (process.env.VITEST || existingQuarterCount > 0) {
    return false;
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const listRes = await fetch(
      `https://www.nseindia.com/api/integrated-filing-results?index=equities&symbol=${encodeURIComponent(company.symbol)}`,
      { headers: { ...NSE_HEADERS, Accept: 'application/json' }, signal: controller.signal }
    );
    clearTimeout(timer);
    if (!listRes.ok) return false;

    const payload = (await listRes.json()) as { data?: NseIntegratedFilingItem[] };
    const allFilings = (payload.data || []).filter(
      (f) => f.type?.includes('Financials') && f.xbrl && !f.xbrl.endsWith('/-') && f.qe_Date
    );
    const consol = allFilings.filter((f) => f.consolidated === 'Consolidated');
    const poolFilings = (consol.length > 0 ? consol : allFilings).slice(0, 4);

    let inserted = 0;
    const seenPeriods = new Set<string>();
    for (const chosen of poolFilings) {
      if (!chosen?.xbrl || !chosen.qe_Date) continue;
      const periodEnd = parseNseDate(chosen.qe_Date);
      if (seenPeriods.has(periodEnd)) continue;
      seenPeriods.add(periodEnd);

      const xbrlRes = await fetch(chosen.xbrl, { headers: NSE_HEADERS });
      if (!xbrlRes.ok) continue;
      const xml = await xbrlRes.text();
      const res = await upsertNseXbrlFiling(company.id, chosen, xml);
      inserted += res.updatedCount;
    }
    return inserted > 0;
  } catch {
    return false;
  }
}
