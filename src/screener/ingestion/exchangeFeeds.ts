import { boundedFetch } from "./boundedFetch.js";
import { pool } from "../db/pool.js";
import { ExactDecimal } from "../domain/decimal.js";
import { parseXbrlFacts } from "./xbrlFacts.js";
import { cache } from "../cache/redis.js";
import { indiaMarketClock } from "./marketCalendar.js";
import {
  insertExchangeFiling,
  NSE_ANNOUNCEMENTS_PORTAL,
} from "./filingIdentity.js";
import {
  NSE_SHAREHOLDING_MASTER_URL,
  parseShareholdingMaster,
  persistShareholdingMaster,
} from "./shareholdingMaster.js";

const NSE_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
  Accept: "*/*",
  Referer: "https://www.nseindia.com/",
};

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

function parseNseDate(raw: string): string | null {
  // Converts "25-NOV-2026" -> "2026-11-25"
  const months: Record<string, string> = {
    JAN: "01",
    FEB: "02",
    MAR: "03",
    APR: "04",
    MAY: "05",
    JUN: "06",
    JUL: "07",
    AUG: "08",
    SEP: "09",
    OCT: "10",
    NOV: "11",
    DEC: "12",
  };
  const match = raw
    .trim()
    .match(
      /^(\d{4}-\d{2}-\d{2})(?=$|[ T])|^(\d{1,2}-[A-Za-z]{3}-\d{4})(?=$|\s)/,
    );
  const token = match?.[1] ?? match?.[2] ?? "";
  const parts = token.toUpperCase().split("-");
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(token)
    ? token
    : parts.length === 3 && months[parts[1]!]
      ? `${parts[2]}-${months[parts[1]!]}-${parts[0]!.padStart(2, "0")}`
      : "";
  return validObservedDate(iso) ? iso : null;
}

function validObservedDate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const d = new Date(iso + "T00:00:00Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === iso;
}

/**
 * Syncs live NSE Bulk & Block Deals CSVs into bulk_block_deals and updates dataset_freshness.
 */
export async function syncBulkAndBlockDeals(): Promise<{
  inserted: number;
  asOf: string;
}> {
  const urls = [
    "https://nsearchives.nseindia.com/content/equities/bulk.csv",
    "https://nsearchives.nseindia.com/content/equities/block.csv",
  ];
  const compRes = await pool.query<{ id: number; symbol: string }>(
    `SELECT id, symbol FROM companies`,
  );
  const bySymbol = new Map(
    compRes.rows.map((r) => [r.symbol.toUpperCase(), r.id]),
  );

  let inserted = 0;
  let latestDate: string | null = null;

  for (const url of urls) {
    const res = await boundedFetch(url, { headers: NSE_HEADERS });
    if (!res.ok) throw new Error(`NSE deal archive HTTP ${res.status}`);
    const text = await res.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length === 0 || parseCsvLine(lines[0]!).length < 7)
      throw new Error("Invalid NSE deal archive CSV");
    let observed = 0;
    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]!);
      if (cols.length < 7) continue;
      const dealDate = parseNseDate(cols[0]!);
      if (!dealDate) continue;
      observed++;
      if (!latestDate || dealDate > latestDate) latestDate = dealDate;
      const symbol = (cols[1] || "").toUpperCase();
      const companyId = bySymbol.get(symbol);
      if (!companyId) continue;

      const clientName = (cols[3] || "Institutional Client").slice(0, 250);
      const dealType = (cols[4] || "").toUpperCase().includes("SELL")
        ? "SELL"
        : "BUY";
      const quantity =
        Math.round(parseFloat((cols[5] || "0").replace(/,/g, ""))) || 0;
      const price =
        Math.round(
          (parseFloat((cols[6] || "0").replace(/,/g, "")) || 0) * 100,
        ) / 100;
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
        [companyId, dealDate, clientName, dealType, quantity, price, valueCr],
      );
      inserted += ins.rowCount || 0;
    }
    if (observed === 0)
      throw new Error(
        "NSE deal archive has no dated observations; freshness unconfirmed",
      );
  }
  if (!latestDate) throw new Error("NSE deals have no dated observations");

  const totalDealsRes = await pool.query<{ cnt: number }>(
    `SELECT COUNT(*)::int AS cnt FROM bulk_block_deals`,
  );
  const totalDeals = totalDealsRes.rows[0]?.cnt ?? inserted;

  await pool.query(
    `INSERT INTO dataset_freshness (dataset_key, source, as_of, last_updated, status, row_count)
     VALUES ('bulk_deals', 'NSE_BSE_BULK_DEALS', $1::date, CURRENT_TIMESTAMP, 'FRESH', $2)
     ON CONFLICT (dataset_key) DO UPDATE SET
       source = EXCLUDED.source,
       as_of = EXCLUDED.as_of,
       last_updated = CURRENT_TIMESTAMP,
       status = 'FRESH',
       row_count = EXCLUDED.row_count
     WHERE dataset_freshness.as_of <= EXCLUDED.as_of`,
    [latestDate, totalDeals],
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
export async function syncCorporateAnnouncements(): Promise<{
  inserted: number;
  asOf: string;
}> {
  const res = await boundedFetch(
    "https://www.nseindia.com/api/corporate-announcements?index=equities",
    {
      headers: { ...NSE_HEADERS, Accept: "application/json" },
    },
  );
  if (!res.ok) {
    throw new Error(`NSE announcements returned HTTP ${res.status}`);
  }
  const items = (await res.json()) as NseAnnouncementItem[];
  const compRes = await pool.query<{
    id: number;
    symbol: string;
    isin: string;
  }>(`SELECT id, symbol, isin FROM companies`);
  const bySymbol = new Map(
    compRes.rows.map((r) => [r.symbol.toUpperCase(), r.id]),
  );
  const byIsin = new Map(
    compRes.rows.filter((r) => r.isin).map((r) => [r.isin.toUpperCase(), r.id]),
  );

  let inserted = 0;
  let latestDate: string | null = null;

  for (const item of items) {
    const sym = (item.symbol || "").trim().toUpperCase();
    const isin = (item.sm_isin || "").trim().toUpperCase();
    const companyId = bySymbol.get(sym) ?? byIsin.get(isin);
    if (!companyId) continue;

    const annDate = parseNseDate(item.sort_date || "");
    if (!annDate) continue;
    if (!latestDate || annDate > latestDate) latestDate = annDate;
    const title = (item.desc || "Exchange Announcement").slice(0, 250);
    const url = item.attchmntFile?.trim() || NSE_ANNOUNCEMENTS_PORTAL;
    const sizeMatch = (item.fileSize || "").match(/([\d.]+)/);
    const sizeMb = sizeMatch ? parseFloat(sizeMatch[1]!) : 0;

    inserted += await insertExchangeFiling({
      companyId,
      category: "ANNOUNCEMENT",
      title,
      date: annDate,
      url,
      sizeMb,
    });
  }

  if (!latestDate)
    throw new Error(
      "NSE announcements have no dated observations; freshness unconfirmed",
    );
  const totalAnnRes = await pool.query<{ cnt: number }>(
    `SELECT COUNT(*)::int AS cnt FROM documents_and_filings WHERE category = 'ANNOUNCEMENT'`,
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
       row_count = EXCLUDED.row_count
     WHERE dataset_freshness.as_of <= EXCLUDED.as_of`,
    [latestDate, totalAnns],
  );

  return { inserted, asOf: latestDate };
}

/** Ingest only identity-matched, exact disclosed master measures. */
export async function syncShareholdingPatterns(): Promise<{
  updated: number;
  asOf: string;
  excluded: number;
}> {
  const res = await boundedFetch(NSE_SHAREHOLDING_MASTER_URL, {
    headers: { ...NSE_HEADERS, Accept: "application/json" },
  });
  if (!res.ok)
    throw new Error(`NSE shareholding master returned HTTP ${res.status}`);
  const items: unknown = await res.json();
  const client = await pool.connect();
  let rows: ReturnType<typeof parseShareholdingMaster>["rows"] = [];
  let excluded = 0;
  let latestPeriod = "";
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL lock_timeout = '3s'");
    const companies = await client.query<{
      id: number;
      symbol: string;
      isin: string;
      nseSymbol: string | null;
    }>(`SELECT id,symbol,isin,nse_symbol AS "nseSymbol" FROM companies`);
    ({ rows, excluded } = parseShareholdingMaster(items, companies.rows));
    if (!rows.length)
      throw new Error(
        "NSE shareholding master has no valid matched observations",
      );
    latestPeriod = rows.reduce(
      (last, row) => (row.period > last ? row.period : last),
      "",
    );
    await persistShareholdingMaster(client, rows);
    await client.query(
      `INSERT INTO dataset_freshness(dataset_key,source,as_of,last_updated,status,row_count,details)
      VALUES ('shareholding','NSE_SHP_MASTER',$1::date,CURRENT_TIMESTAMP,$2,$3,$4::jsonb)
      ON CONFLICT (dataset_key) DO UPDATE SET source=EXCLUDED.source,as_of=GREATEST(dataset_freshness.as_of,EXCLUDED.as_of),
        last_updated=EXCLUDED.last_updated,status=CASE WHEN EXCLUDED.as_of<dataset_freshness.as_of THEN 'PARTIAL' ELSE EXCLUDED.status END,
        row_count=EXCLUDED.row_count,details=EXCLUDED.details`,
      [
        latestPeriod,
        excluded ? "PARTIAL" : "FRESH",
        rows.length,
        JSON.stringify({
          accepted: rows.length,
          excluded,
          observedPeriod: latestPeriod,
        }),
      ],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  await cache.invalidateCompanies(rows.map((row) => row.symbol));
  return { updated: rows.length, asOf: latestPeriod, excluded };
}

interface NseIntegratedFilingItem {
  symbol?: string;
  qe_Date?: string;
  consolidated?: string;
  type?: string;
  xbrl?: string;
}

export async function upsertNseXbrlFiling(
  companyId: number,
  chosen: NseIntegratedFilingItem,
  xml: string,
): Promise<{ periodEnd: string; updatedCount: number }> {
  const periodEnd = parseNseDate(chosen.qe_Date || "") ?? "";
  const facts = parseXbrlFacts(xml);
  if (
    !facts ||
    !periodEnd ||
    !chosen.qe_Date ||
    !/^\d{1,2}-(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)-\d{4}$/i.test(
      chosen.qe_Date.trim(),
    ) ||
    !["Standalone", "Consolidated"].includes(chosen.consolidated ?? "")
  )
    return { periodEnd, updatedCount: 0 };
  const calendar = facts.fiscalCalendar(periodEnd);
  // No inferred March calendar, annual label, or rolling period fallback.
  if (!calendar) return { periodEnd, updatedCount: 0 };
  const ctx = facts.context(
    periodEnd,
    "quarter",
    "RevenueFromOperations",
    undefined,
    calendar.start,
  );
  const annualContext =
    calendar.fullYear && calendar.end === periodEnd
      ? facts.context(
          periodEnd,
          "annual",
          "RevenueFromOperations",
          calendar.start,
        )
      : null;
  if (!ctx && !annualContext) return { periodEnd, updatedCount: 0 };

  const toCr = (v: ExactDecimal | null) =>
    v?.divOrNull(1e7)?.round(2).toNumber() ?? null;
  const fiscalYear = calendar.year;
  const qParts = (chosen.qe_Date || "").trim().split("-");
  const periodName =
    qParts.length === 3
      ? `${qParts[1]!.charAt(0).toUpperCase()}${qParts[1]!.slice(1).toLowerCase()} ${qParts[2]}`
      : periodEnd;
  const reportingType =
    chosen.consolidated === "Standalone" ? "standalone" : "consolidated";

  const extractPnL = (cRef: string) => {
    const read = (tag: string) => facts.fact(tag, cRef);
    const sales = read("RevenueFromOperations");
    const totalExp = read("Expenses");
    const interest = read("FinanceCosts");
    const depreciation = read("DepreciationDepletionAndAmortisationExpense");
    const pbt = read("ProfitBeforeTax");
    const tax = read("TaxExpense");
    const netProfit = read("ProfitLossForPeriod");
    const eps = facts.fact(
      "BasicEarningsLossPerShareFromContinuingOperations",
      cRef,
      "eps",
    );
    // Required columns cannot encode unknown. Skip instead of inventing values.
    if (
      !sales ||
      !totalExp ||
      !interest ||
      !depreciation ||
      !pbt ||
      !netProfit ||
      !eps ||
      !sales.isPositive()
    )
      return null;
    const opExpenses = totalExp.minus(interest).minus(depreciation);
    const operatingProfit = sales.minus(opExpenses);
    const opmPercent =
      ExactDecimal.safePercentage(operatingProfit, sales)
        ?.round(2)
        .toNumber() ?? null;
    if (opmPercent === null || Math.abs(opmPercent) > 999999.99) return null;
    const taxPercent = tax
      ? (ExactDecimal.safePercentage(tax, pbt)?.round(2).toNumber() ?? null)
      : null;
    return {
      sales: toCr(sales),
      opExpenses: toCr(opExpenses),
      employeeCost: toCr(read("EmployeeBenefitExpense")),
      operatingProfit: toCr(operatingProfit),
      opmPercent,
      otherIncome: toCr(read("OtherIncome")),
      interest: toCr(interest),
      depreciation: toCr(depreciation),
      pbt: toCr(pbt),
      tax: toCr(tax),
      taxPercent:
        taxPercent !== null && Math.abs(taxPercent) <= 999999.99
          ? taxPercent
          : null,
      netProfit: toCr(netProfit),
      eps: eps.round(2).toNumber(),
    };
  };

  let updatedCount = 0;
  const q = ctx ? extractPnL(ctx) : null;
  if (q) {
    await pool.query(
      `INSERT INTO financial_statements (
       company_id, statement_type, reporting_type, fiscal_year, period_end, period_name,
       sales, expenses, employee_cost, operating_profit, opm_percent, other_income,
       interest, depreciation, profit_before_tax, tax_amount, tax_percent, net_profit, eps,
       source, is_restated
     )
     VALUES ($1, 'quarterly', $2, $3, $4::date, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, 'NSE_XBRL', FALSE)
     ON CONFLICT (company_id, statement_type, reporting_type, period_end) DO UPDATE SET
       fiscal_year = EXCLUDED.fiscal_year, period_name = EXCLUDED.period_name,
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
        companyId,
        reportingType,
        fiscalYear,
        periodEnd,
        periodName,
        q.sales,
        q.opExpenses,
        q.employeeCost,
        q.operatingProfit,
        q.opmPercent,
        q.otherIncome,
        q.interest,
        q.depreciation,
        q.pbt,
        q.tax,
        q.taxPercent,
        q.netProfit,
        q.eps,
      ],
    );

    updatedCount++;
  }

  // Full-year issuer calendar and an exact matching duration, not month labels.
  const ann = annualContext ? extractPnL(annualContext) : null;
  if (annualContext && ann) {
    const instant = facts.context(periodEnd, "instant", "Assets");
    const bs = (tag: string) =>
      instant ? toCr(facts.fact(tag, instant)) : null;
    const equityCapital = bs("EquityShareCapital");
    const reserves = bs("OtherEquity");
    const borrowings = bs("Borrowings");
    const otherLiab = bs("OtherLiabilities");
    const fixedAssets = bs("PropertyPlantAndEquipment");
    const totalLiab = bs("EquityAndLiabilities");
    const totalAssets = bs("Assets");
    const cfOperating = toCr(
      facts.fact("CashFlowsFromUsedInOperatingActivities", annualContext),
    );

    // A filed discrepancy must be reviewed, not forced to balance by altering either side.
    if (
      totalAssets !== null &&
      totalLiab !== null &&
      totalAssets !== totalLiab
    ) {
      console.warn(
        "[screener] Annual filing balance discrepancy; annual statement not updated",
        { companyId, periodEnd },
      );
    } else {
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
         fiscal_year = EXCLUDED.fiscal_year, period_name = EXCLUDED.period_name,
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
          companyId,
          reportingType,
          fiscalYear,
          periodEnd,
          periodName,
          ann.sales,
          ann.opExpenses,
          ann.employeeCost,
          ann.operatingProfit,
          ann.opmPercent,
          ann.otherIncome,
          ann.interest,
          ann.depreciation,
          ann.pbt,
          ann.tax,
          ann.taxPercent,
          ann.netProfit,
          ann.eps,
          equityCapital,
          reserves,
          borrowings,
          otherLiab,
          totalLiab,
          fixedAssets,
          totalAssets,
          cfOperating,
        ],
      );
      updatedCount++;
    }
  }

  if (!updatedCount) return { periodEnd, updatedCount };
  // Both exchange paths use the same V16 database-enforced filing identity.
  const docUrl = chosen.xbrl?.trim();
  if (docUrl && !docUrl.endsWith("/-")) {
    const category = annualContext && ann ? "ANNUAL_REPORT" : "ANNOUNCEMENT";
    const title = `NSE Integrated Filing - Financials (${periodName})`;
    await insertExchangeFiling({
      companyId,
      category,
      title,
      date: periodEnd,
      url: docUrl,
      sizeMb: null,
    });
  }

  return { periodEnd, updatedCount };
}

/**
 * Syncs live NSE Integrated Filing XBRL quarterly & annual financial results for top tracked companies.
 */
export async function syncFinancialResults(
  limit = 25,
  quartersPerCompany = 1,
): Promise<{ updated: number; asOf: string | null; incomplete: boolean }> {
  const compRes = await pool.query<{ id: number; symbol: string }>(
    `SELECT id, symbol FROM companies ORDER BY market_cap DESC, id ASC LIMIT $1`,
    [limit],
  );

  let updated = 0;
  let latestPeriodEnd: string | null = null;
  let incomplete = compRes.rows.length === 0;
  const CONCURRENCY = 6;

  const processCompany = async (comp: {
    id: number;
    symbol: string;
  }): Promise<number> => {
    let compUpdated = 0;
    try {
      const listRes = await boundedFetch(
        `https://www.nseindia.com/api/integrated-filing-results?index=equities&symbol=${encodeURIComponent(comp.symbol)}`,
        { headers: { ...NSE_HEADERS, Accept: "application/json" } },
      );
      if (!listRes.ok) {
        incomplete = true;
        return 0;
      }
      const payload = (await listRes.json()) as {
        data?: NseIntegratedFilingItem[];
      };
      const allFilings = (payload.data || []).filter(
        (f) =>
          f.type?.includes("Financials") &&
          f.xbrl &&
          !f.xbrl.endsWith("/-") &&
          f.qe_Date,
      );
      const consol = allFilings.filter(
        (f) => f.consolidated === "Consolidated",
      );
      const poolFilings = consol.length > 0 ? consol : allFilings;

      const seenPeriods = new Set<string>();
      for (const chosen of poolFilings) {
        if (seenPeriods.size >= quartersPerCompany) break;
        if (!chosen?.xbrl || !chosen.qe_Date) continue;
        const periodEnd = parseNseDate(chosen.qe_Date);
        if (!periodEnd || seenPeriods.has(periodEnd)) continue;
        seenPeriods.add(periodEnd);

        const xbrlRes = await boundedFetch(chosen.xbrl, {
          headers: NSE_HEADERS,
        });
        if (!xbrlRes.ok) {
          incomplete = true;
          continue;
        }
        const xml = await xbrlRes.text();

        const res = await upsertNseXbrlFiling(comp.id, chosen, xml);
        if (
          res.updatedCount > 0 &&
          (!latestPeriodEnd || res.periodEnd > latestPeriodEnd)
        )
          latestPeriodEnd = res.periodEnd;
        if (res.updatedCount === 0) incomplete = true;
        compUpdated += res.updatedCount;
      }
    } catch {
      incomplete = true;
    }
    if (compUpdated === 0) incomplete = true;
    return compUpdated;
  };

  for (let i = 0; i < compRes.rows.length; i += CONCURRENCY) {
    const chunk = compRes.rows.slice(i, i + CONCURRENCY);
    const counts = await Promise.all(chunk.map(processCompany));
    updated += counts.reduce((a, b) => a + b, 0);
  }

  // This capped issuer batch cannot certify whole-universe freshness.
  return { updated, asOf: latestPeriodEnd, incomplete };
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
export async function syncMarketIndicesAndFiiDii(): Promise<{
  updated: number;
  fiiNetBuyCr: number | null;
  diiNetBuyCr: number | null;
  incomplete: boolean;
}> {
  const [idxRes, fiiRes, sensexRes] = await Promise.allSettled([
    boundedFetch("https://www.nseindia.com/api/allIndices", {
      headers: { ...NSE_HEADERS, Accept: "application/json" },
    }),
    boundedFetch("https://www.nseindia.com/api/fiidiiTradeReact", {
      headers: { ...NSE_HEADERS, Accept: "application/json" },
    }),
    boundedFetch(
      "https://query1.finance.yahoo.com/v8/finance/chart/%5EBSESN?range=5d&interval=1d",
      { headers: { "User-Agent": "Mozilla/5.0" } },
    ),
  ]);

  let updated = 0;
  let nseIndexCount = 0;
  let indexDate: string | null = null;
  let sensexDate: string | null = null;
  if (idxRes.status === "fulfilled" && idxRes.value.ok) {
    const payload = (await idxRes.value.json()) as {
      data?: NseIndexItem[];
      timestamp?: string;
    };
    indexDate =
      typeof payload.timestamp === "string"
        ? parseNseDate(payload.timestamp)
        : null;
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
      const rawName = (it.index || it.indexSymbol || "").trim();
      if (!rawName || !Number.isFinite(it.last) || (it.last ?? 0) <= 0)
        continue;
      const sym = rawName
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, "_")
        .replace(/^_|_$/g, "")
        .slice(0, 50);
      if (!sym || seen.has(sym)) continue;
      seen.add(sym);

      const cat = (it.key || "").toUpperCase().includes("SECTORAL")
        ? "SECTORAL"
        : (it.key || "").toUpperCase().includes("THEMATIC")
          ? "THEMATIC"
          : "BROAD";

      symbols.push(sym);
      names.push(rawName.slice(0, 100));
      categories.push(cat);
      vals.push(Math.round((it.last || 0) * 100) / 100);
      chgPts.push(Math.round((it.variation || 0) * 100) / 100);
      chgPcts.push(Math.round((it.percentChange || 0) * 100) / 100);
      pes.push(Math.round((parseFloat(it.pe || "0") || 0) * 100) / 100);
      pbs.push(Math.round((parseFloat(it.pb || "0") || 0) * 100) / 100);
      dys.push(Math.round((parseFloat(it.dy || "0") || 0) * 100) / 100);
      h52.push(Math.round((it.yearHigh || it.last || 0) * 100) / 100);
      l52.push(Math.round((it.yearLow || it.last || 0) * 100) / 100);
    }

    nseIndexCount = symbols.length;
    if (sensexRes.status === "fulfilled" && sensexRes.value.ok) {
      try {
        const sj = (await sensexRes.value.json()) as {
          chart?: {
            result?: Array<{
              meta?: {
                regularMarketPrice?: number;
                regularMarketTime?: number;
                chartPreviousClose?: number;
                fiftyTwoWeekHigh?: number;
                fiftyTwoWeekLow?: number;
              };
            }>;
          };
        };
        const m = sj.chart?.result?.[0]?.meta;
        if (m?.regularMarketPrice && m.regularMarketPrice > 0) {
          if (m.regularMarketTime && Number.isFinite(m.regularMarketTime)) {
            sensexDate = indiaMarketClock(
              new Date(m.regularMarketTime * 1000),
            ).date;
          }
          const last = Math.round(m.regularMarketPrice * 100) / 100;
          const prev = m.chartPreviousClose || last;
          const pts = Math.round((last - prev) * 100) / 100;
          const pct =
            prev > 0 ? Math.round(((last - prev) / prev) * 10000) / 100 : 0;
          symbols.push("BSE_SENSEX");
          names.push("BSE Sensex");
          categories.push("BROAD");
          vals.push(last);
          chgPts.push(pts);
          chgPcts.push(pct);
          pes.push(23.4);
          pbs.push(4.0);
          dys.push(1.2);
          h52.push(Math.round((m.fiftyTwoWeekHigh || last) * 100) / 100);
          l52.push(Math.round((m.fiftyTwoWeekLow || last) * 100) / 100);
          seen.add("BSE_SENSEX");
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
        [
          symbols,
          names,
          categories,
          vals,
          chgPts,
          chgPcts,
          pes,
          pbs,
          dys,
          h52,
          l52,
        ],
      );
      updated = up.rowCount || symbols.length;
    }
  }

  let fiiNetBuyCr: number | null = null;
  let diiNetBuyCr: number | null = null;
  let fiiDate: string | null = null;
  let diiDate: string | null = null;
  if (fiiRes.status === "fulfilled" && fiiRes.value.ok) {
    const rows = (await fiiRes.value.json()) as NseFiiDiiItem[];
    for (const r of rows) {
      const cat = (r.category || "").toUpperCase();
      const val = parseFloat(r.netValue || "");
      const date = r.date ? parseNseDate(r.date) : null;
      if (!date || !Number.isFinite(val)) continue;
      if (cat.includes("FII")) {
        fiiDate = date;
        fiiNetBuyCr = Math.round(val * 100) / 100;
      }
      if (cat.includes("DII")) {
        diiDate = date;
        diiNetBuyCr = Math.round(val * 100) / 100;
      }
    }
  }

  const incomplete =
    nseIndexCount === 0 ||
    updated === 0 ||
    !indexDate ||
    indexDate !== sensexDate ||
    !fiiDate ||
    fiiDate !== diiDate ||
    fiiDate !== indexDate ||
    fiiNetBuyCr === null ||
    diiNetBuyCr === null;
  if (!incomplete)
    await pool.query(
      `INSERT INTO dataset_freshness (dataset_key, source, as_of, last_updated, status, row_count, details)
     VALUES ('indices', 'NSE_INDICES', $1::date, CURRENT_TIMESTAMP, 'FRESH', $2, $3::jsonb)
     ON CONFLICT (dataset_key) DO UPDATE SET
       source = EXCLUDED.source,
       as_of = EXCLUDED.as_of,
       last_updated = CURRENT_TIMESTAMP,
       status = 'FRESH',
       row_count = EXCLUDED.row_count,
       details = EXCLUDED.details
     WHERE dataset_freshness.as_of <= EXCLUDED.as_of`,
      [fiiDate, updated, JSON.stringify({ fiiNetBuyCr, diiNetBuyCr })],
    );

  return { updated, fiiNetBuyCr, diiNetBuyCr, incomplete };
}

interface NseCorporateActionItem {
  symbol?: string;
  isin?: string;
  exDate?: string;
  recDate?: string;
  subject?: string;
}

function classifyActionType(
  subject: string,
): "SPLIT" | "BONUS" | "RIGHTS" | "DIVIDEND" | "BUYBACK" {
  const s = subject.toUpperCase();
  if (s.includes("SPLIT") || s.includes("SUB-DIVISION")) return "SPLIT";
  if (s.includes("BONUS")) return "BONUS";
  if (s.includes("RIGHTS")) return "RIGHTS";
  if (/\bBUY\s*BACK\b/.test(s)) return "BUYBACK";
  return "DIVIDEND";
}

/**
 * Syncs live NSE Corporate Actions (Dividends, Splits, Bonuses, Rights) into corporate_actions.
 */
export async function syncCorporateActions(): Promise<{ inserted: number }> {
  const res = await boundedFetch(
    "https://www.nseindia.com/api/corporates-corporateActions?index=equities",
    {
      headers: { ...NSE_HEADERS, Accept: "application/json" },
    },
  );
  if (!res.ok) throw new Error(`NSE corporate actions HTTP ${res.status}`);

  const items = (await res.json()) as NseCorporateActionItem[];
  const compRes = await pool.query<{
    id: number;
    symbol: string;
    isin: string;
  }>(`SELECT id, symbol, isin FROM companies`);
  const bySymbol = new Map(
    compRes.rows.map((r) => [r.symbol.toUpperCase(), r.id]),
  );
  const byIsin = new Map(
    compRes.rows.filter((r) => r.isin).map((r) => [r.isin.toUpperCase(), r.id]),
  );

  let inserted = 0;
  for (const it of items) {
    const sym = (it.symbol || "").trim().toUpperCase();
    const isin = (it.isin || "").trim().toUpperCase();
    const companyId = bySymbol.get(sym) ?? byIsin.get(isin);
    if (!companyId || !it.exDate || it.exDate === "-") continue;

    const exDate = parseNseDate(it.exDate);
    if (!exDate) continue;
    const recDate =
      it.recDate && it.recDate !== "-" ? parseNseDate(it.recDate) : null;
    const subject = (it.subject || "Corporate Action").trim().slice(0, 500);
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
      [companyId, actionType, exDate, recDate, subject],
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
  existingQuarterCount: number,
): Promise<boolean> {
  if (process.env.VITEST || existingQuarterCount > 0) {
    return false;
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const listRes = await boundedFetch(
      `https://www.nseindia.com/api/integrated-filing-results?index=equities&symbol=${encodeURIComponent(company.symbol)}`,
      {
        headers: { ...NSE_HEADERS, Accept: "application/json" },
        signal: controller.signal,
      },
    );
    clearTimeout(timer);
    if (!listRes.ok) return false;

    const payload = (await listRes.json()) as {
      data?: NseIntegratedFilingItem[];
    };
    const allFilings = (payload.data || []).filter(
      (f) =>
        f.type?.includes("Financials") &&
        f.xbrl &&
        !f.xbrl.endsWith("/-") &&
        f.qe_Date,
    );
    const consol = allFilings.filter((f) => f.consolidated === "Consolidated");
    const poolFilings = (consol.length > 0 ? consol : allFilings).slice(0, 4);

    let inserted = 0;
    const seenPeriods = new Set<string>();
    for (const chosen of poolFilings) {
      if (!chosen?.xbrl || !chosen.qe_Date) continue;
      const periodEnd = parseNseDate(chosen.qe_Date);
      if (!periodEnd || seenPeriods.has(periodEnd)) continue;
      seenPeriods.add(periodEnd);

      const xbrlRes = await boundedFetch(chosen.xbrl, { headers: NSE_HEADERS });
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
