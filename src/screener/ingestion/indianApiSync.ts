import { pool, refreshMaterializedView } from '../db/pool.js';
import { getPricePool } from '../db/pricePool.js';
import { cache } from '../cache/redis.js';
import { resolveCanonicalSector } from '../analytics/sectors.js';

export interface IndianApiSyncResult {
  symbol: string;
  companyId: number;
  probeOnly?: boolean;
  topKeys: string[];
  annualsUpserted: number;
  quarterliesUpserted: number;
  shareholdingUpserted: number;
  corporateActionsUpserted?: number;
  documentsInserted: number;
  priceBarsUpserted?: number;
  companyUpdated: boolean;
  sampleFinancialKeys?: string[];
  sampleShareholdingKeys?: string[];
}

function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const cleaned = String(v).replace(/,/g, '').replace(/%$/, '').trim();
  if (!cleaned || cleaned === '—' || cleaned === '-' || /^n\/?a$/i.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function toIsoDate(raw: unknown): string | null {
  if (!raw) return null;
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  return null;
}

function toPeriodName(isoDate: string): string {
  const [y, m] = isoDate.split('-');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const idx = Number(m) - 1;
  return idx >= 0 && idx < 12 ? `${months[idx]} ${y}` : isoDate;
}

function pickLineItem(items: Array<Record<string, any>>, patterns: RegExp[]): number | null {
  for (const pat of patterns) {
    const found = items.find((it) => {
      const k = String(it.key || '').replace(/[\s_-]+/g, '');
      const d = String(it.displayName || it.name || '').trim();
      return pat.test(k) || pat.test(d);
    });
    if (found) {
      const val = toNum(found.value ?? found.val ?? found.amount);
      if (val !== null) return val;
    }
  }
  return null;
}

export interface ParsedIndianApiData {
  about: string | null;
  industry: string | null;
  website: string | null;
  bseCode: string | null;
  nseSymbol: string | null;
  currentPrice: number | null;
  high52w: number | null;
  low52w: number | null;
  marketCap: number | null;
  sharesOutstanding: number | null;
  annuals: Array<Record<string, any>>;
  quarterlies: Array<Record<string, any>>;
  shareholding: Array<{
    quarterEnd: string;
    quarterName: string;
    promoter: number;
    fii: number;
    dii: number;
    govt: number;
    pub: number;
  }>;
  corporateActions: Array<{
    actionType: 'BONUS' | 'DIVIDEND' | 'RIGHTS' | 'SPLIT';
    exDate: string;
    recordDate: string | null;
    description: string;
  }>;
  news: Array<{ title: string; date: string; url: string }>;
  sampleFinancialKeys: string[];
  sampleShareholdingKeys: string[];
}

export function parseIndianApiPayload(payload: Record<string, any>): ParsedIndianApiData {
  const profile = (payload.companyProfile || {}) as Record<string, any>;
  const about =
    typeof profile.companyDescription === 'string' && profile.companyDescription.trim().length > 20
      ? profile.companyDescription.trim()
      : typeof payload.description === 'string' && payload.description.trim().length > 20
        ? payload.description.trim()
        : null;

  const industry =
    typeof payload.industry === 'string' && payload.industry.trim()
      ? payload.industry.trim()
      : typeof profile.mgIndustry === 'string' && profile.mgIndustry.trim()
        ? profile.mgIndustry.trim()
        : null;

  const rawSite = profile.website || profile.companyWebsite || payload.website || null;
  const website = typeof rawSite === 'string' && rawSite.trim().length > 4 ? rawSite.trim() : null;

  const bseCode = typeof profile.exchangeCodeBse === 'string' && profile.exchangeCodeBse.trim()
    ? profile.exchangeCodeBse.trim()
    : null;
  const nseSymbol = typeof profile.exchangeCodeNse === 'string' && profile.exchangeCodeNse.trim()
    ? profile.exchangeCodeNse.trim().toUpperCase()
    : null;

  const reusable = (payload.stockDetailsReusableData || {}) as Record<string, any>;
  const curPriceObj = (payload.currentPrice || {}) as Record<string, any>;
  const currentPrice = toNum(curPriceObj.NSE ?? curPriceObj.BSE ?? payload.currentPrice ?? reusable.price);
  const high52w = toNum(payload.yearHigh ?? reusable.yhigh);
  const low52w = toNum(payload.yearLow ?? reusable.ylow);
  const marketCap = toNum(reusable.marketCap);
  let sharesOutstanding: number | null = null;

  const annuals: Array<Record<string, any>> = [];
  const quarterlies: Array<Record<string, any>> = [];
  const rawFinancials = Array.isArray(payload.financials) ? payload.financials : [];
  const sampleFinancialKeys = rawFinancials[0] ? Object.keys(rawFinancials[0]) : [];

  for (const f of rawFinancials) {
    const typeStr = String(f.Type || f.type || f.statementType || '').toLowerCase();
    const isQuarterly = /interim|quarter|qtr/i.test(typeStr);
    const periodEnd = toIsoDate(f.EndDate || f.endDate || f.periodEnd || f.period_end || f.date);
    if (!periodEnd) continue;

    const fiscalYear = Number(f.FiscalYear || f.fiscalYear || periodEnd.slice(0, 4));
    const map = f.stockFinancialMap || f.financialMap || null;

    let sales: number | null = null;
    let expenses: number | null = null;
    let materialCost: number | null = null;
    let otherExpenses: number | null = null;
    let operatingProfit: number | null = null;
    let otherIncome: number | null = null;
    let interest: number | null = null;
    let depreciation: number | null = null;
    let pbt: number | null = null;
    let taxAmount: number | null = null;
    let netProfit: number | null = null;
    let eps: number | null = null;
    let dps: number | null = null;
    let equityCapital: number | null = null;
    let reserves: number | null = null;
    let borrowings: number | null = null;
    let otherLiabilities: number | null = null;
    let totalLiabilities: number | null = null;
    let fixedAssets: number | null = null;
    let investments: number | null = null;
    let otherAssets: number | null = null;
    let totalAssets: number | null = null;
    let cfOperating: number | null = null;
    let cfInvesting: number | null = null;
    let cfFinancing: number | null = null;

    if (map && typeof map === 'object') {
      const inc: Array<Record<string, any>> = Array.isArray(map.INC) ? map.INC : [];
      const bal: Array<Record<string, any>> = Array.isArray(map.BAL) ? map.BAL : [];
      const cas: Array<Record<string, any>> = Array.isArray(map.CAS) ? map.CAS : [];

      sales = pickLineItem(inc, [/^Total\s*Revenue$/i, /^Interest\s*Income\s*Bank$/i, /^Net\s*Interest\s*Income$/i, /^Revenue$/i, /^Sales$/i]);
      expenses = pickLineItem(inc, [/^Total\s*Operating\s*Expense$/i, /^Non.?Interest\s*Expense\s*Bank$/i, /^Operating\s*Expense$/i, /^Expenses$/i]);
      if (expenses !== null && expenses < 0) expenses = Math.abs(expenses);
      materialCost = pickLineItem(inc, [/^Cost\s*of\s*Revenue/i, /^Material\s*Cost/i]);
      otherExpenses = pickLineItem(inc, [/^Selling\/General\/Admin/i, /^Other\s*Operating\s*Expenses/i]);
      operatingProfit = pickLineItem(inc, [/^Operating\s*Income$/i, /^Operating\s*Profit$/i, /^Net\s*Interest\s*Inc\s*After\s*Loan\s*Loss\s*Prov$/i, /^EBITDA$/i]);
      otherIncome = pickLineItem(inc, [/^Non.?Interest\s*Income\s*Bank$/i, /^Other\s*Income$/i]);
      interest = pickLineItem(inc, [/^Total\s*Interest\s*Expense$/i, /^Interest\s*Expense$/i, /^InterestInc\(Exp\)Net/i, /^Interest$/i]);
      if (interest !== null && interest < 0) interest = Math.abs(interest);
      depreciation = pickLineItem(inc, [/Depreciation/i]);
      pbt = pickLineItem(inc, [/Net\s*Income\s*Before\s*Taxes/i, /Income\s*Before\s*Tax/i, /Profit\s*Before\s*Tax/i, /^PBT$/i]);
      taxAmount = pickLineItem(inc, [/^Provision\s*for\s*Income\s*Taxes$/i, /^Income\s*Tax/i, /^Tax\s*Expense$/i]);
      if (taxAmount !== null && taxAmount < 0) taxAmount = Math.abs(taxAmount);
      netProfit = pickLineItem(inc, [/^Net\s*Income\s*After\s*Taxes$/i, /^Diluted\s*Net\s*Income$/i, /^Net\s*Income$/i, /^Net\s*Profit$/i]);
      eps = pickLineItem(inc, [/Diluted\s*EPS/i, /Basic\s*EPS/i, /Diluted\s*Normalized\s*EPS/i, /^EPS$/i]);
      dps = pickLineItem(inc, [/^DPS.?Common\s*Stock/i, /Dividend\s*Per\s*Share/i]);

      equityCapital = pickLineItem(bal, [/Common\s*Stock/i, /Share\s*Capital/i, /Equity\s*Capital/i]);
      reserves = pickLineItem(bal, [/Retained\s*Earnings/i, /^Reserves$/i]);
      const totalEquity = pickLineItem(bal, [/^Total\s*Equity$/i, /Shareholders\s*Equity/i]);
      borrowings = pickLineItem(bal, [/^Total\s*Debt$/i, /Long\s*Term\s*Debt/i, /Borrowing/i]);
      totalLiabilities = pickLineItem(bal, [/Total\s*Liabilities\s*&\s*Shareholders/i, /^Total\s*Liabilities$/i]);
      fixedAssets = pickLineItem(bal, [/Property\/Plant\/Equipment/i, /Fixed\s*Assets/i]);
      investments = pickLineItem(bal, [/Long\s*Term\s*Investments/i, /^Investments$/i]);
      totalAssets = pickLineItem(bal, [/^Total\s*Assets$/i]);
      if (sharesOutstanding === null) {
        const sh = pickLineItem(bal, [/Total\s*Common\s*Shares\s*Outstanding/i, /Diluted\s*Weighted\s*Average\s*Shares/i]);
        if (sh !== null && sh > 0) sharesOutstanding = sh;
      }
      if (totalEquity !== null && totalEquity > (reserves ?? 0)) {
        reserves = Math.round((totalEquity - (equityCapital ?? 0)) * 100) / 100;
      }
      if (totalAssets !== null && totalAssets > 0) {
        totalLiabilities = totalAssets;
        otherLiabilities = Math.max(
          0,
          Math.round((totalLiabilities - (equityCapital ?? 0) - (reserves ?? 0) - (borrowings ?? 0)) * 100) / 100,
        );
        otherAssets = Math.max(
          0,
          Math.round((totalAssets - (fixedAssets ?? 0) - (investments ?? 0)) * 100) / 100,
        );
      }

      cfOperating = pickLineItem(cas, [/Cash from Operating/i, /Operating Activities/i]);
      cfInvesting = pickLineItem(cas, [/Cash from Investing/i, /Investing Activities/i]);
      cfFinancing = pickLineItem(cas, [/Cash from Financing/i, /Financing Activities/i]);
    } else {
      sales = toNum(f.sales ?? f.revenue);
      expenses = toNum(f.expenses);
      operatingProfit = toNum(f.operatingProfit ?? f.operating_profit);
      otherIncome = toNum(f.otherIncome ?? f.other_income);
      interest = toNum(f.interest);
      depreciation = toNum(f.depreciation);
      pbt = toNum(f.pbt ?? f.profit_before_tax);
      netProfit = toNum(f.netProfit ?? f.net_profit);
      eps = toNum(f.eps);
      totalAssets = toNum(f.totalAssets ?? f.total_assets);
      totalLiabilities = toNum(f.totalLiabilities ?? f.total_liabilities);
      cfOperating = toNum(f.cfOperating ?? f.cf_operating);
      cfInvesting = toNum(f.cfInvesting ?? f.cf_investing);
      cfFinancing = toNum(f.cfFinancing ?? f.cf_financing);
    }

    if (sales === null && netProfit === null && totalAssets === null) continue;

    if (operatingProfit === null && sales !== null && expenses !== null) {
      operatingProfit = Math.round((sales - expenses) * 100) / 100;
    }
    const clampPct = (v: number) => Math.max(-999.99, Math.min(999.99, v));
    const opmPercent =
      sales && sales !== 0 && operatingProfit !== null
        ? clampPct(Math.round((operatingProfit / sales) * 10000) / 100)
        : 0;
    const cfNet =
      cfOperating !== null || cfInvesting !== null || cfFinancing !== null
        ? Math.round(((cfOperating ?? 0) + (cfInvesting ?? 0) + (cfFinancing ?? 0)) * 100) / 100
        : 0;

    const resolvedPbt = pbt ?? netProfit ?? 0;
    const taxPercent =
      resolvedPbt > 0 && taxAmount !== null
        ? clampPct(Math.round((taxAmount / resolvedPbt) * 10000) / 100)
        : 0;
    const dividendPayoutPercent =
      dps !== null && eps && eps > 0
        ? Math.min(100, Math.round((dps / eps) * 10000) / 100)
        : 0;

    const row = {
      fiscalYear: Number.isFinite(fiscalYear) ? fiscalYear : Number(periodEnd.slice(0, 4)),
      periodEnd,
      periodName: toPeriodName(periodEnd),
      sales: sales ?? 0,
      expenses: expenses ?? 0,
      materialCost: materialCost ?? 0,
      otherExpenses: otherExpenses ?? 0,
      operatingProfit: operatingProfit ?? 0,
      opmPercent,
      otherIncome: otherIncome ?? 0,
      interest: interest ?? 0,
      depreciation: depreciation ?? 0,
      pbt: resolvedPbt,
      taxAmount: taxAmount ?? 0,
      taxPercent,
      netProfit: netProfit ?? 0,
      eps: eps ?? 0,
      dividendPayoutPercent,
      equityCapital: equityCapital ?? 0,
      reserves: reserves ?? 0,
      borrowings: borrowings ?? 0,
      otherLiabilities: otherLiabilities ?? 0,
      totalLiabilities: totalLiabilities ?? 0,
      fixedAssets: fixedAssets ?? 0,
      investments: investments ?? 0,
      otherAssets: otherAssets ?? 0,
      totalAssets: totalAssets ?? 0,
      cfOperating: cfOperating ?? 0,
      cfInvesting: cfInvesting ?? 0,
      cfFinancing: cfFinancing ?? 0,
      cfNet,
    };

    if (isQuarterly) quarterlies.push(row);
    else annuals.push(row);
  }

  // Shareholding parsing
  const rawSh = Array.isArray(payload.shareholding) ? payload.shareholding : [];
  const sampleShareholdingKeys = rawSh[0] ? Object.keys(rawSh[0]) : [];
  const byQuarter = new Map<string, { promoter: number; fii: number; dii: number; govt: number; pub: number }>();

  for (const cat of rawSh) {
    const catName = String(cat.categoryName || cat.displayName || cat.name || '').toLowerCase();
    const entries = Array.isArray(cat.categories) ? cat.categories : [cat];
    for (const ent of entries) {
      const qEnd = toIsoDate(ent.holdingDate || ent.quarterEnd || ent.date);
      const pct = toNum(ent.percentage ?? ent.value);
      if (!qEnd || pct === null) continue;
      const cur = byQuarter.get(qEnd) || { promoter: 0, fii: 0, dii: 0, govt: 0, pub: 0 };
      if (/promot/i.test(catName)) cur.promoter = pct;
      else if (/fii|foreign/i.test(catName)) cur.fii = pct;
      else if (/dii|domestic|mutual/i.test(catName)) cur.dii = pct;
      else if (/govt|government/i.test(catName)) cur.govt = pct;
      else if (/public|retail|other/i.test(catName)) cur.pub += pct;
      byQuarter.set(qEnd, cur);
    }
  }

  const shareholding = Array.from(byQuarter.entries())
    .map(([quarterEnd, v]) => ({
      quarterEnd,
      quarterName: toPeriodName(quarterEnd),
      ...v,
    }))
    .sort((a, b) => a.quarterEnd.localeCompare(b.quarterEnd));

  const rawNews = Array.isArray(payload.recentNews) ? payload.recentNews : [];
  const news = rawNews
    .filter((n: any) => n && (n.headline || n.title))
    .slice(0, 10)
    .map((n: any) => ({
      title: String(n.headline || n.title).slice(0, 300),
      date: toIsoDate(n.date || n.publishedAt) || new Date().toISOString().slice(0, 10),
      url: String(n.url || n.link || ''),
    }));

  const rawCorp = (payload.stockCorporateActionData || {}) as Record<string, any>;
  const corporateActions: ParsedIndianApiData['corporateActions'] = [];
  const corpTypes: Array<{ key: string; type: 'BONUS' | 'DIVIDEND' | 'RIGHTS' | 'SPLIT'; dateKeys: string[] }> = [
    { key: 'bonus', type: 'BONUS', dateKeys: ['xbDate', 'sortDate', 'recordDate'] },
    { key: 'dividend', type: 'DIVIDEND', dateKeys: ['xdDate', 'sortDate', 'recordDate'] },
    { key: 'rights', type: 'RIGHTS', dateKeys: ['xrDate', 'exDate', 'sortDate', 'recordDate'] },
    { key: 'splits', type: 'SPLIT', dateKeys: ['xsDate', 'exDate', 'sortDate', 'recordDate'] },
  ];
  for (const ct of corpTypes) {
    const list = Array.isArray(rawCorp[ct.key]) ? rawCorp[ct.key] : [];
    for (const item of list.slice(0, 20)) {
      if (!item || typeof item !== 'object') continue;
      let exDate: string | null = null;
      for (const dk of ct.dateKeys) {
        exDate = toIsoDate(item[dk]);
        if (exDate) break;
      }
      if (!exDate) continue;
      const recordDate = toIsoDate(item.recordDate);
      const description = String(item.remarks || item.interimOrFinal || ct.type).trim().slice(0, 500);
      corporateActions.push({ actionType: ct.type, exDate, recordDate, description });
    }
  }

  return {
    about,
    industry,
    website,
    bseCode,
    nseSymbol,
    currentPrice,
    high52w,
    low52w,
    marketCap,
    sharesOutstanding,
    annuals,
    quarterlies,
    shareholding,
    corporateActions,
    news,
    sampleFinancialKeys,
    sampleShareholdingKeys,
  };
}

const INDIAN_API_SYMBOL_ALIASES: Record<string, string> = {
  ZOMATO: 'ETERNAL',
};

export async function syncCompanyFromIndianApi(
  symbol: string,
  options: { probeOnly?: boolean; skipMvRefresh?: boolean } = {},
): Promise<IndianApiSyncResult> {
  const apiKey = (process.env.INDIAN_API_KEY || '').trim();
  if (!apiKey || apiKey === '[SENSITIVE]') {
    throw new Error('INDIAN_API_KEY is not configured in environment.');
  }

  const cleanSym = symbol.trim().toUpperCase();
  const apiSym = INDIAN_API_SYMBOL_ALIASES[cleanSym] || cleanSym;
  const compRes = await pool.query<{ id: number; symbol: string; about: string | null; industry: string; sector: string }>(
    `SELECT id, symbol, about, industry, sector FROM companies WHERE symbol = $1`,
    [cleanSym],
  );
  if (compRes.rows.length === 0) {
    throw new Error(`Company '${cleanSym}' not found in companies table.`);
  }
  const company = compRes.rows[0]!;

  const res = await fetch(`https://stock.indianapi.in/stock?name=${encodeURIComponent(apiSym)}`, {
    headers: { 'X-Api-Key': apiKey, Accept: 'application/json' },
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`IndianAPI HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }

  const payload = (await res.json()) as Record<string, any>;
  const topKeys = Object.keys(payload);
  const parsed = parseIndianApiPayload(payload);

  if (options.probeOnly) {
    const firstFin = Array.isArray(payload.financials) ? payload.financials[0] : null;
    const firstInc = Array.isArray(firstFin?.stockFinancialMap?.INC) ? firstFin.stockFinancialMap.INC.slice(0, 12) : [];
    return {
      symbol: cleanSym,
      companyId: company.id,
      probeOnly: true,
      topKeys,
      annualsUpserted: parsed.annuals.length,
      quarterliesUpserted: parsed.quarterlies.length,
      shareholdingUpserted: parsed.shareholding.length,
      documentsInserted: parsed.news.length,
      companyUpdated: false,
      sampleFinancialKeys: parsed.sampleFinancialKeys,
      sampleShareholdingKeys: parsed.sampleShareholdingKeys,
      ...(firstFin ? {
        debugFirstFin: {
          Type: firstFin.Type,
          FiscalYear: firstFin.FiscalYear,
          EndDate: firstFin.EndDate,
          StatementDate: firstFin.StatementDate,
          incSample: firstInc,
        },
      } : {}),
    } as IndianApiSyncResult;
  }

  let companyUpdated = false;
  const resolvedSector = resolveCanonicalSector(company.sector, parsed.industry || company.industry);
  if (
    parsed.about ||
    parsed.industry ||
    parsed.website ||
    parsed.bseCode ||
    parsed.nseSymbol ||
    (parsed.currentPrice !== null && parsed.currentPrice > 0) ||
    (parsed.high52w !== null && parsed.high52w > 0) ||
    (parsed.low52w !== null && parsed.low52w > 0) ||
    (parsed.marketCap !== null && parsed.marketCap > 0) ||
    (parsed.sharesOutstanding !== null && parsed.sharesOutstanding > 0) ||
    resolvedSector !== company.sector
  ) {
    await pool.query(
      `UPDATE companies
       SET about = COALESCE($2, about),
           industry = CASE WHEN industry IS NULL OR industry = 'Diversified' THEN COALESCE($3, industry) ELSE industry END,
           sector = $4,
           website = CASE WHEN website IS NULL OR website = '' THEN COALESCE($5, website) ELSE website END,
           bse_code = COALESCE(NULLIF(bse_code, ''), $6, bse_code),
           nse_symbol = COALESCE(NULLIF(nse_symbol, ''), $7, nse_symbol),
           current_price = CASE WHEN $8::numeric > 0 THEN $8::numeric ELSE current_price END,
           high_52w = CASE WHEN $9::numeric > 0 THEN GREATEST(high_52w, $9::numeric) ELSE high_52w END,
           low_52w = CASE WHEN $10::numeric > 0 AND (low_52w <= 0 OR $10::numeric < low_52w) THEN $10::numeric ELSE low_52w END,
           market_cap = CASE WHEN $11::numeric > 0 AND (market_cap IS NULL OR market_cap <= 0) THEN $11::numeric ELSE market_cap END,
           shares_outstanding = CASE WHEN $12::numeric > 0 AND (shares_outstanding IS NULL OR shares_outstanding <= 0) THEN $12::numeric ELSE shares_outstanding END,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [
        company.id,
        parsed.about,
        parsed.industry,
        resolvedSector,
        parsed.website,
        parsed.bseCode,
        parsed.nseSymbol,
        parsed.currentPrice,
        parsed.high52w,
        parsed.low52w,
        parsed.marketCap,
        parsed.sharesOutstanding,
      ],
    );
    companyUpdated = true;
  }

  const upsertStatements = async (rows: Array<Record<string, any>>, stmtType: 'annual' | 'quarterly') => {
    let count = 0;
    for (const r of rows) {
      await pool.query(
        `INSERT INTO financial_statements (
           company_id, statement_type, reporting_type, fiscal_year, period_end, period_name,
           sales, expenses, material_cost, other_expenses, operating_profit, opm_percent, other_income, interest, depreciation,
           profit_before_tax, tax_amount, tax_percent, net_profit, eps, dividend_payout_percent,
           equity_capital, reserves, borrowings, other_liabilities, total_liabilities,
           fixed_assets, investments, other_assets, total_assets,
           cf_operating, cf_investing, cf_financing, cf_net, source
         ) VALUES (
           $1, $2, 'consolidated', $3, $4::date, $5,
           $6, $7, $8, $9, $10, $11, $12, $13, $14,
           $15, $16, $17, $18, $19, $20,
           $21, $22, $23, $24, $25,
           $26, $27, $28, $29,
           $30, $31, $32, $33, 'INDIAN_API'
         )
         ON CONFLICT (company_id, statement_type, reporting_type, period_end) DO UPDATE SET
           sales = CASE WHEN EXCLUDED.sales <> 0 THEN EXCLUDED.sales ELSE financial_statements.sales END,
           expenses = CASE WHEN EXCLUDED.expenses <> 0 THEN EXCLUDED.expenses ELSE financial_statements.expenses END,
           material_cost = CASE WHEN EXCLUDED.material_cost <> 0 THEN EXCLUDED.material_cost ELSE financial_statements.material_cost END,
           other_expenses = CASE WHEN EXCLUDED.other_expenses <> 0 THEN EXCLUDED.other_expenses ELSE financial_statements.other_expenses END,
           operating_profit = CASE WHEN EXCLUDED.operating_profit <> 0 THEN EXCLUDED.operating_profit ELSE financial_statements.operating_profit END,
           opm_percent = CASE WHEN EXCLUDED.opm_percent <> 0 THEN EXCLUDED.opm_percent ELSE financial_statements.opm_percent END,
           other_income = CASE WHEN EXCLUDED.other_income <> 0 THEN EXCLUDED.other_income ELSE financial_statements.other_income END,
           interest = CASE WHEN EXCLUDED.interest <> 0 THEN EXCLUDED.interest ELSE financial_statements.interest END,
           depreciation = CASE WHEN EXCLUDED.depreciation <> 0 THEN EXCLUDED.depreciation ELSE financial_statements.depreciation END,
           profit_before_tax = CASE WHEN EXCLUDED.profit_before_tax <> 0 THEN EXCLUDED.profit_before_tax ELSE financial_statements.profit_before_tax END,
           tax_amount = CASE WHEN EXCLUDED.tax_amount <> 0 THEN EXCLUDED.tax_amount ELSE financial_statements.tax_amount END,
           tax_percent = CASE WHEN EXCLUDED.tax_percent <> 0 THEN EXCLUDED.tax_percent ELSE financial_statements.tax_percent END,
           net_profit = CASE WHEN EXCLUDED.net_profit <> 0 THEN EXCLUDED.net_profit ELSE financial_statements.net_profit END,
           eps = CASE WHEN EXCLUDED.eps <> 0 THEN EXCLUDED.eps ELSE financial_statements.eps END,
           dividend_payout_percent = CASE WHEN EXCLUDED.dividend_payout_percent <> 0 THEN EXCLUDED.dividend_payout_percent ELSE financial_statements.dividend_payout_percent END,
           equity_capital = CASE WHEN EXCLUDED.equity_capital <> 0 THEN EXCLUDED.equity_capital ELSE financial_statements.equity_capital END,
           reserves = CASE WHEN EXCLUDED.reserves <> 0 THEN EXCLUDED.reserves ELSE financial_statements.reserves END,
           borrowings = CASE WHEN EXCLUDED.borrowings <> 0 THEN EXCLUDED.borrowings ELSE financial_statements.borrowings END,
           other_liabilities = CASE WHEN EXCLUDED.other_liabilities <> 0 THEN EXCLUDED.other_liabilities ELSE financial_statements.other_liabilities END,
           total_liabilities = CASE WHEN EXCLUDED.total_liabilities <> 0 THEN EXCLUDED.total_liabilities ELSE financial_statements.total_liabilities END,
           fixed_assets = CASE WHEN EXCLUDED.fixed_assets <> 0 THEN EXCLUDED.fixed_assets ELSE financial_statements.fixed_assets END,
           investments = CASE WHEN EXCLUDED.investments <> 0 THEN EXCLUDED.investments ELSE financial_statements.investments END,
           other_assets = CASE WHEN EXCLUDED.other_assets <> 0 THEN EXCLUDED.other_assets ELSE financial_statements.other_assets END,
           total_assets = CASE WHEN EXCLUDED.total_assets <> 0 THEN EXCLUDED.total_assets ELSE financial_statements.total_assets END,
           cf_operating = CASE WHEN EXCLUDED.cf_operating <> 0 THEN EXCLUDED.cf_operating ELSE financial_statements.cf_operating END,
           cf_investing = CASE WHEN EXCLUDED.cf_investing <> 0 THEN EXCLUDED.cf_investing ELSE financial_statements.cf_investing END,
           cf_financing = CASE WHEN EXCLUDED.cf_financing <> 0 THEN EXCLUDED.cf_financing ELSE financial_statements.cf_financing END,
           cf_net = CASE WHEN EXCLUDED.cf_net <> 0 THEN EXCLUDED.cf_net ELSE financial_statements.cf_net END,
           updated_at = CURRENT_TIMESTAMP`,
        [
          company.id,
          stmtType,
          r.fiscalYear,
          r.periodEnd,
          r.periodName,
          r.sales,
          r.expenses,
          r.materialCost ?? 0,
          r.otherExpenses ?? 0,
          r.operatingProfit,
          r.opmPercent,
          r.otherIncome,
          r.interest,
          r.depreciation,
          r.pbt,
          r.taxAmount,
          r.taxPercent,
          r.netProfit,
          r.eps,
          r.dividendPayoutPercent,
          r.equityCapital,
          r.reserves,
          r.borrowings,
          r.otherLiabilities,
          r.totalLiabilities,
          r.fixedAssets,
          r.investments,
          r.otherAssets,
          r.totalAssets,
          r.cfOperating,
          r.cfInvesting,
          r.cfFinancing,
          r.cfNet,
        ],
      );
      count++;
    }
    return count;
  };

  const annualsUpserted = await upsertStatements(parsed.annuals, 'annual');
  const quarterliesUpserted = await upsertStatements(parsed.quarterlies, 'quarterly');

  let shareholdingUpserted = 0;
  for (const sh of parsed.shareholding) {
    if (sh.fii <= 0 && sh.dii <= 0 && sh.promoter <= 0) continue;
    await pool.query(
      `INSERT INTO shareholding_patterns (
         company_id, quarter_end, quarter_name,
         promoter_holding, fii_holding, dii_holding, government_holding, public_holding
       ) VALUES ($1, $2::date, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (company_id, quarter_end) DO UPDATE SET
         promoter_holding = CASE WHEN EXCLUDED.promoter_holding > 0 THEN EXCLUDED.promoter_holding ELSE shareholding_patterns.promoter_holding END,
         fii_holding = CASE WHEN EXCLUDED.fii_holding > 0 THEN EXCLUDED.fii_holding ELSE shareholding_patterns.fii_holding END,
         dii_holding = CASE WHEN EXCLUDED.dii_holding > 0 THEN EXCLUDED.dii_holding ELSE shareholding_patterns.dii_holding END,
         government_holding = CASE WHEN EXCLUDED.government_holding > 0 THEN EXCLUDED.government_holding ELSE shareholding_patterns.government_holding END,
         public_holding = CASE WHEN EXCLUDED.public_holding > 0 THEN EXCLUDED.public_holding ELSE shareholding_patterns.public_holding END`,
      [company.id, sh.quarterEnd, sh.quarterName, sh.promoter, sh.fii, sh.dii, sh.govt, sh.pub],
    );
    shareholdingUpserted++;
  }

  let documentsInserted = 0;
  // Remove any previously inserted relative-path URLs that cannot resolve externally
  await pool.query(`DELETE FROM documents_and_filings WHERE company_id = $1 AND url NOT LIKE 'http%'`, [company.id]);
  for (const n of parsed.news) {
    if (!n.url || !/^https?:\/\//i.test(n.url)) continue;
    const cat = /result|q[1-4]|quarter|earnings|profit|revenue/i.test(n.title)
      ? 'EARNINGS'
      : /dividend|split|bonus|buyback|board|agm|merger|acquir/i.test(n.title)
        ? 'CORPORATE_ACTION'
        : 'MARKET';
    const ins = await pool.query(
      `INSERT INTO market_news (company_id, symbol, category, title, source_name, published_at, url)
       VALUES ($1, $2, $3, $4, 'INDIAN_API', $5::date, $6)
       ON CONFLICT (url) DO NOTHING`,
      [company.id, cleanSym, cat, n.title.slice(0, 290), n.date, n.url],
    );
    if ((ins.rowCount ?? 0) > 0) documentsInserted++;
  }

  let corporateActionsUpserted = 0;
  for (const ca of parsed.corporateActions) {
    const existingCa = await pool.query<{ id: number }>(
      `SELECT id FROM corporate_actions WHERE company_id = $1 AND action_type = $2 AND ex_date = $3::date LIMIT 1`,
      [company.id, ca.actionType, ca.exDate],
    );
    if (existingCa.rows.length > 0) {
      await pool.query(
        `UPDATE corporate_actions SET record_date = COALESCE($1::date, record_date), description = COALESCE(NULLIF($2, ''), description) WHERE id = $3`,
        [ca.recordDate, ca.description, existingCa.rows[0]!.id],
      );
    } else {
      await pool.query(
        `INSERT INTO corporate_actions (company_id, action_type, ex_date, record_date, description)
         VALUES ($1, $2, $3::date, $4::date, $5)`,
        [company.id, ca.actionType, ca.exDate, ca.recordDate, ca.description],
      );
    }
    corporateActionsUpserted++;
  }

  // Backfill up to 5Y daily historical price series and remove synthetic SEED_FIXTURE gaps
  let priceBarsUpserted = 0;
  try {
    const histRes = await fetch(
      `https://stock.indianapi.in/historical_data?stock_name=${encodeURIComponent(apiSym)}&period=5yr&filter=default`,
      { headers: { 'X-Api-Key': apiKey, Accept: 'application/json' } },
    );
    if (histRes.ok) {
      const histJson = (await histRes.json()) as Record<string, any>;
      const datasets = Array.isArray(histJson.datasets) ? histJson.datasets : [];
      const priceDs = datasets.find((d: any) => /price/i.test(String(d.metric || d.label || ''))) || datasets[0];
      const volDs = datasets.find((d: any) => /volume/i.test(String(d.metric || d.label || '')));
      const volByDate = new Map<string, { volume: number; deliveryPct: number }>();
      if (Array.isArray(volDs?.values)) {
        for (const pair of volDs.values) {
          if (!Array.isArray(pair) || pair.length < 2) continue;
          const dStr = toIsoDate(pair[0]);
          const v = toNum(pair[1]);
          const meta = pair[2] && typeof pair[2] === 'object' ? (pair[2] as Record<string, any>) : null;
          const delPct = toNum(meta?.delivery);
          if (dStr && v !== null && v >= 0) {
            volByDate.set(dStr, {
              volume: Math.round(v),
              deliveryPct: delPct !== null && delPct >= 0 && delPct <= 100 ? delPct : 0,
            });
          }
        }
      }
      const rawValues: Array<[string, number | string]> = Array.isArray(priceDs?.values) ? priceDs.values : [];
      const parsedBars: Array<{ date: string; close: number; volume: number; delVol: number; delPct: number }> = [];
      for (const pair of rawValues) {
        if (!Array.isArray(pair) || pair.length < 2) continue;
        const dStr = toIsoDate(pair[0]);
        const closeVal = toNum(pair[1]);
        if (dStr && closeVal !== null && closeVal > 0) {
          const vm = volByDate.get(dStr);
          const vol = vm?.volume ?? 0;
          const delPct = vm?.deliveryPct ?? 0;
          const delVol = vol > 0 && delPct > 0 ? Math.round(vol * (delPct / 100)) : 0;
          parsedBars.push({ date: dStr, close: closeVal, volume: vol, delVol, delPct });
        }
      }
      if (parsedBars.length > 20) {
        const pricePool = getPricePool(company.id);
        await pricePool.query(`DELETE FROM price_history WHERE company_id = $1 AND source = 'SEED_FIXTURE'`, [company.id]);
        const BATCH = 400;
        for (let i = 0; i < parsedBars.length; i += BATCH) {
          const chunk = parsedBars.slice(i, i + BATCH);
          await pricePool.query(
            `INSERT INTO price_history (company_id, date, open, high, low, close, volume, delivery_volume, delivery_percentage, source)
             SELECT $1, u.d, u.c, u.c, u.c, u.c, u.v, u.dv, u.dp, 'INDIAN_API'
             FROM UNNEST($2::date[], $3::numeric[], $4::bigint[], $5::bigint[], $6::numeric[]) AS u(d, c, v, dv, dp)
             ON CONFLICT (company_id, date) DO UPDATE SET
               volume = CASE WHEN price_history.volume = 0 AND EXCLUDED.volume > 0 THEN EXCLUDED.volume ELSE price_history.volume END,
               delivery_volume = CASE WHEN COALESCE(price_history.delivery_volume, 0) = 0 AND EXCLUDED.delivery_volume > 0 THEN EXCLUDED.delivery_volume ELSE price_history.delivery_volume END,
               delivery_percentage = CASE WHEN COALESCE(price_history.delivery_percentage, 0) = 0 AND EXCLUDED.delivery_percentage > 0 THEN EXCLUDED.delivery_percentage ELSE price_history.delivery_percentage END`,
            [
              company.id,
              chunk.map((b) => b.date),
              chunk.map((b) => b.close),
              chunk.map((b) => b.volume),
              chunk.map((b) => b.delVol),
              chunk.map((b) => b.delPct),
            ],
          );
          priceBarsUpserted += chunk.length;
        }
      }
    }
  } catch {
    // Non-fatal: keep existing EOD Bhavcopy bars if historical_data fails
  }

  if (!options.skipMvRefresh) {
    await refreshMaterializedView().catch(() => {});
  }
  await cache.invalidateCompany(cleanSym);

  return {
    symbol: cleanSym,
    companyId: company.id,
    topKeys,
    annualsUpserted,
    quarterliesUpserted,
    shareholdingUpserted,
    corporateActionsUpserted,
    documentsInserted,
    priceBarsUpserted,
    companyUpdated,
    sampleFinancialKeys: parsed.sampleFinancialKeys,
    sampleShareholdingKeys: parsed.sampleShareholdingKeys,
  };
}
