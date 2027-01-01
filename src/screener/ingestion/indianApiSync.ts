import { boundedFetch } from "./boundedFetch.js";
import {
  configuredIndianApiKey,
  IndianApiAccessError,
} from "./indianApiAccess.js";
import { pool, refreshMaterializedView } from "../db/pool.js";
import { cache } from "../cache/redis.js";
import { resolveCanonicalSector } from "../analytics/sectors.js";
import { ExactDecimal } from "../domain/decimal.js";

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
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const cleaned = String(v).replace(/,/g, "").replace(/%$/, "").trim();
  if (
    !cleaned ||
    cleaned === "—" ||
    cleaned === "-" ||
    /^n\/?a$/i.test(cleaned)
  )
    return null;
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
  const [y, m] = isoDate.split("-");
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const idx = Number(m) - 1;
  return idx >= 0 && idx < 12 ? `${months[idx]} ${y}` : isoDate;
}

function pickLineItem(
  items: Array<Record<string, any>>,
  patterns: RegExp[],
): number | null {
  for (const pat of patterns) {
    const found = items.find((it) => {
      const k = String(it.key || "").replace(/[\s_-]+/g, "");
      const d = String(it.displayName || it.name || "").trim();
      return pat.test(k) || pat.test(d);
    });
    if (found) {
      const val = toNum(found.value ?? found.val ?? found.amount);
      if (val !== null) return val;
    }
  }
  return null;
}

export async function upsertIndianApiStatements(
  companyId: number,
  rows: Array<Record<string, any>>,
  stmtType: "annual" | "quarterly",
) {
  let count = 0;
  for (const r of rows) {
    if (!r.writableBasis) continue;
    const upserted = await pool.query(
      `INSERT INTO financial_statements (
           company_id, statement_type, reporting_type, fiscal_year, period_end, period_name,
           sales, expenses, material_cost, other_expenses, operating_profit, opm_percent, other_income, interest, depreciation,
           profit_before_tax, tax_amount, tax_percent, net_profit, eps, dividend_payout_percent,
           equity_capital, reserves, borrowings, other_liabilities, total_liabilities,
           fixed_assets, investments, other_assets, total_assets,
           cf_operating, cf_investing, cf_financing, cf_net, source
         ) VALUES (
           $1, $2, $34, $3, $4::date, $5,
           $6, $7, $8, $9, $10, $11, $12, $13, $14,
           $15, $16, $17, $18, $19, $20,
           $21, $22, $23, $24, $25,
           $26, $27, $28, $29,
           $30, $31, $32, $33, 'INDIAN_API'
         )
         ON CONFLICT (company_id, statement_type, reporting_type, period_end) DO UPDATE SET
           sales = EXCLUDED.sales,
           expenses = EXCLUDED.expenses,
           material_cost = EXCLUDED.material_cost,
           other_expenses = EXCLUDED.other_expenses,
           operating_profit = EXCLUDED.operating_profit,
           opm_percent = EXCLUDED.opm_percent,
           other_income = EXCLUDED.other_income,
           interest = EXCLUDED.interest,
           depreciation = EXCLUDED.depreciation,
           profit_before_tax = EXCLUDED.profit_before_tax,
           tax_amount = EXCLUDED.tax_amount,
           tax_percent = EXCLUDED.tax_percent,
           net_profit = EXCLUDED.net_profit,
           eps = EXCLUDED.eps,
           dividend_payout_percent = EXCLUDED.dividend_payout_percent,
           equity_capital = EXCLUDED.equity_capital,
           reserves = EXCLUDED.reserves,
           borrowings = EXCLUDED.borrowings,
           other_liabilities = EXCLUDED.other_liabilities,
           total_liabilities = EXCLUDED.total_liabilities,
           fixed_assets = EXCLUDED.fixed_assets,
           investments = EXCLUDED.investments,
           other_assets = EXCLUDED.other_assets,
           total_assets = EXCLUDED.total_assets,
           cf_operating = EXCLUDED.cf_operating,
           cf_investing = EXCLUDED.cf_investing,
           cf_financing = EXCLUDED.cf_financing,
           cf_net = EXCLUDED.cf_net,
           updated_at = CURRENT_TIMESTAMP
         WHERE financial_statements.source = 'INDIAN_API'`,
      [
        companyId,
        stmtType,
        r.fiscalYear,
        r.periodEnd,
        r.periodName,
        r.sales,
        r.expenses,
        r.materialCost,
        r.otherExpenses,
        r.operatingProfit,
        r.opmPercent,
        r.otherIncome,
        r.interest,
        r.depreciation,
        r.pbt,
        r.taxAmount,
        r.taxPercent,
        r.periodProfit,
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
        r.writableBasis,
      ],
    );
    count += upserted.rowCount ?? 0;
  }
  return count;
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
    actionType: "BONUS" | "DIVIDEND" | "RIGHTS" | "SPLIT";
    exDate: string;
    recordDate: string | null;
    description: string;
  }>;
  news: Array<{ title: string; date: string; url: string }>;
  sampleFinancialKeys: string[];
  sampleShareholdingKeys: string[];
}

export function parseIndianApiPayload(
  payload: Record<string, any>,
): ParsedIndianApiData {
  const profile = (payload.companyProfile || {}) as Record<string, any>;
  const about =
    typeof profile.companyDescription === "string" &&
    profile.companyDescription.trim().length > 20
      ? profile.companyDescription.trim()
      : typeof payload.description === "string" &&
          payload.description.trim().length > 20
        ? payload.description.trim()
        : null;

  const industry =
    typeof payload.industry === "string" && payload.industry.trim()
      ? payload.industry.trim()
      : typeof profile.mgIndustry === "string" && profile.mgIndustry.trim()
        ? profile.mgIndustry.trim()
        : null;

  const rawSite =
    profile.website || profile.companyWebsite || payload.website || null;
  const website =
    typeof rawSite === "string" && rawSite.trim().length > 4
      ? rawSite.trim()
      : null;

  const bseCode =
    typeof profile.exchangeCodeBse === "string" &&
    profile.exchangeCodeBse.trim()
      ? profile.exchangeCodeBse.trim()
      : null;
  const nseSymbol =
    typeof profile.exchangeCodeNse === "string" &&
    profile.exchangeCodeNse.trim()
      ? profile.exchangeCodeNse.trim().toUpperCase()
      : null;

  const reusable = (payload.stockDetailsReusableData || {}) as Record<
    string,
    any
  >;
  const curPriceObj = (payload.currentPrice || {}) as Record<string, any>;
  const currentPrice = toNum(
    curPriceObj.NSE ??
      curPriceObj.BSE ??
      payload.currentPrice ??
      reusable.price,
  );
  const high52w = toNum(payload.yearHigh ?? reusable.yhigh);
  const low52w = toNum(payload.yearLow ?? reusable.ylow);
  const marketCap = toNum(reusable.marketCap);

  const annuals: Array<Record<string, any>> = [];
  const quarterlies: Array<Record<string, any>> = [];
  const rawFinancials = Array.isArray(payload.financials)
    ? payload.financials
    : [];
  const sampleFinancialKeys = rawFinancials[0]
    ? Object.keys(rawFinancials[0])
    : [];

  for (const f of rawFinancials) {
    const typeStr = String(
      f.Type || f.type || f.statementType || "",
    ).toLowerCase();
    const isQuarterly = /interim|quarter|qtr/i.test(typeStr);
    const periodEnd = toIsoDate(
      f.EndDate || f.endDate || f.periodEnd || f.period_end || f.date,
    );
    if (!periodEnd) continue;

    const fiscalYear = Number(
      f.FiscalYear || f.fiscalYear || periodEnd.slice(0, 4),
    );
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

    if (map && typeof map === "object") {
      const inc: Array<Record<string, any>> = Array.isArray(map.INC)
        ? map.INC
        : [];
      const bal: Array<Record<string, any>> = Array.isArray(map.BAL)
        ? map.BAL
        : [];
      const cas: Array<Record<string, any>> = Array.isArray(map.CAS)
        ? map.CAS
        : [];

      sales = pickLineItem(inc, [
        /^Total\s*Revenue$/i,
        /^Interest\s*Income\s*Bank$/i,
        /^Net\s*Interest\s*Income$/i,
        /^Revenue$/i,
        /^Sales$/i,
      ]);
      expenses = pickLineItem(inc, [
        /^Total\s*Operating\s*Expense$/i,
        /^Non.?Interest\s*Expense\s*Bank$/i,
        /^Operating\s*Expense$/i,
        /^Expenses$/i,
      ]);
      if (expenses !== null && expenses < 0) expenses = Math.abs(expenses);
      materialCost = pickLineItem(inc, [
        /^Cost\s*of\s*Revenue/i,
        /^Material\s*Cost/i,
      ]);
      otherExpenses = pickLineItem(inc, [
        /^Selling\/General\/Admin/i,
        /^Other\s*Operating\s*Expenses/i,
      ]);
      operatingProfit = pickLineItem(inc, [
        /^Operating\s*Income$/i,
        /^Operating\s*Profit$/i,
        /^Net\s*Interest\s*Inc\s*After\s*Loan\s*Loss\s*Prov$/i,
      ]);
      otherIncome = pickLineItem(inc, [
        /^Non.?Interest\s*Income\s*Bank$/i,
        /^Other\s*Income$/i,
      ]);
      interest = pickLineItem(inc, [
        /^Total\s*Interest\s*Expense$/i,
        /^Interest\s*Expense$/i,
        /^InterestInc\(Exp\)Net/i,
        /^Interest$/i,
      ]);
      if (interest !== null && interest < 0) interest = Math.abs(interest);
      depreciation = pickLineItem(inc, [/Depreciation/i]);
      pbt = pickLineItem(inc, [
        /Net\s*Income\s*Before\s*Taxes/i,
        /Income\s*Before\s*Tax/i,
        /Profit\s*Before\s*Tax/i,
        /^PBT$/i,
      ]);
      taxAmount = pickLineItem(inc, [
        /^Provision\s*for\s*Income\s*Taxes$/i,
        /^Income\s*Tax/i,
        /^Tax\s*Expense$/i,
      ]);
      netProfit = pickLineItem(inc, [
        /^Net\s*Income\s*After\s*Taxes$/i,
        /^Net\s*Income$/i,
        /^Net\s*Profit$/i,
      ]);
      eps = pickLineItem(inc, [/Diluted\s*EPS/i, /Basic\s*EPS/i, /^EPS$/i]);
      dps = pickLineItem(inc, [
        /^DPS.?Common\s*Stock/i,
        /Dividend\s*Per\s*Share/i,
      ]);

      equityCapital = pickLineItem(bal, [
        /Common\s*Stock/i,
        /Share\s*Capital/i,
        /Equity\s*Capital/i,
      ]);
      reserves = pickLineItem(bal, [/Retained\s*Earnings/i, /^Reserves$/i]);
      borrowings = pickLineItem(bal, [
        /^Total\s*Debt$/i,
        /^Total\s*Borrowings$/i,
      ]);
      totalLiabilities = pickLineItem(bal, [
        /^Total\s*Liabilities\s*(?:&|and)\s*(?:Shareholders.?\s*)?Equity$/i,
        /^Total\s*Equity\s*and\s*Liabilities$/i,
      ]);
      otherLiabilities = pickLineItem(bal, [/^Other\s*Liabilities$/i]);
      otherAssets = pickLineItem(bal, [/^Other\s*Assets$/i]);
      fixedAssets = pickLineItem(bal, [
        /Property\/Plant\/Equipment/i,
        /Fixed\s*Assets/i,
      ]);
      investments = pickLineItem(bal, [
        /Long\s*Term\s*Investments/i,
        /^Investments$/i,
      ]);
      totalAssets = pickLineItem(bal, [/^Total\s*Assets$/i]);
      // Share counts must use the separately reviewed, exact-unit filing ledger.
      // Weighted-average diluted shares and undocumented financial-map units are not outstanding shares.
      cfOperating = pickLineItem(cas, [
        /Cash from Operating/i,
        /Operating Activities/i,
      ]);
      cfInvesting = pickLineItem(cas, [
        /Cash from Investing/i,
        /Investing Activities/i,
      ]);
      cfFinancing = pickLineItem(cas, [
        /Cash from Financing/i,
        /Financing Activities/i,
      ]);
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
      totalLiabilities = toNum(
        f.totalLiabilitiesAndEquity ?? f.total_liabilities_and_equity,
      );
      cfOperating = toNum(f.cfOperating ?? f.cf_operating);
      cfInvesting = toNum(f.cfInvesting ?? f.cf_investing);
      cfFinancing = toNum(f.cfFinancing ?? f.cf_financing);
    }

    if (sales === null && netProfit === null && totalAssets === null) continue;

    if (operatingProfit === null && sales !== null && expenses !== null) {
      operatingProfit = Math.round((sales - expenses) * 100) / 100;
    }
    // NUMERIC(8,2) values outside the database range are unavailable, never silently clamped.
    const percent = (n: number | null, d: number | null) => {
      if (n === null || d === null || d <= 0) return null;
      const pct = Math.round((n / d) * 10000) / 100;
      return Number.isFinite(pct) && Math.abs(pct) <= 999999.99 ? pct : null;
    };
    const opmPercent = percent(operatingProfit, sales);
    // Do not equate incomplete cash-flow subtotals with net change in cash.
    const cfNet =
      map && Array.isArray(map.CAS)
        ? pickLineItem(map.CAS, [
            /^Net\s*(?:Increase|Decrease|Change)\s*in\s*Cash(?:\s*and\s*Cash\s*Equivalents)?$/i,
          ])
        : toNum(f.cfNet ?? f.cf_net);
    const taxPercent = percent(taxAmount, pbt);
    const dividendPayoutPercent = percent(dps, eps);

    const basis = String(f.ReportingType ?? f.Basis ?? "")
      .trim()
      .toLowerCase();
    const currency = String(f.Currency ?? "")
      .trim()
      .toUpperCase();
    const unit = String(f.Unit ?? "")
      .trim()
      .toLowerCase();
    const periodProfit =
      map && Array.isArray(map.INC)
        ? pickLineItem(map.INC, [
            /^Profit\s*Loss\s*For\s*Period$/i,
            /^Total\s*Profit\s*For\s*The\s*Period$/i,
          ])
        : null;
    const balanceReconciled =
      totalAssets === null ||
      totalLiabilities === null ||
      ExactDecimal.from(totalAssets)
        .round(2)
        .equals(ExactDecimal.from(totalLiabilities).round(2));
    const writableBasis =
      balanceReconciled &&
      (basis === "consolidated" || basis === "standalone") &&
      currency === "INR" &&
      /^(crores?|cr)$/.test(unit) &&
      periodProfit !== null &&
      [sales, expenses, operatingProfit, opmPercent, pbt, eps].every(
        (value) => value !== null,
      )
        ? basis
        : null;
    const row = {
      writableBasis,
      periodProfit,
      fiscalYear: Number.isFinite(fiscalYear)
        ? fiscalYear
        : Number(periodEnd.slice(0, 4)),
      periodEnd,
      periodName: toPeriodName(periodEnd),
      sales,
      expenses,
      materialCost,
      otherExpenses,
      operatingProfit,
      opmPercent,
      otherIncome,
      interest,
      depreciation,
      pbt,
      taxAmount,
      taxPercent,
      netProfit,
      eps,
      dividendPayoutPercent,
      equityCapital,
      reserves,
      borrowings,
      otherLiabilities,
      totalLiabilities,
      fixedAssets,
      investments,
      otherAssets,
      totalAssets,
      cfOperating,
      cfInvesting,
      cfFinancing,
      cfNet,
    };

    if (isQuarterly) quarterlies.push(row);
    else annuals.push(row);
  }

  // Shareholding parsing
  const rawSh = Array.isArray(payload.shareholding) ? payload.shareholding : [];
  const sampleShareholdingKeys = rawSh[0] ? Object.keys(rawSh[0]) : [];
  const byQuarter = new Map<
    string,
    { promoter: number; fii: number; dii: number; govt: number; pub: number }
  >();

  for (const cat of rawSh) {
    const catName = String(
      cat.categoryName || cat.displayName || cat.name || "",
    ).toLowerCase();
    const entries = Array.isArray(cat.categories) ? cat.categories : [cat];
    for (const ent of entries) {
      const qEnd = toIsoDate(ent.holdingDate || ent.quarterEnd || ent.date);
      const pct = toNum(ent.percentage ?? ent.value);
      if (!qEnd || pct === null) continue;
      const cur = byQuarter.get(qEnd) || {
        promoter: 0,
        fii: 0,
        dii: 0,
        govt: 0,
        pub: 0,
      };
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
      date:
        toIsoDate(n.date || n.publishedAt) ||
        new Date().toISOString().slice(0, 10),
      url: String(n.url || n.link || ""),
    }));

  const rawCorp = (payload.stockCorporateActionData || {}) as Record<
    string,
    any
  >;
  const corporateActions: ParsedIndianApiData["corporateActions"] = [];
  const corpTypes: Array<{
    key: string;
    type: "BONUS" | "DIVIDEND" | "RIGHTS" | "SPLIT";
    dateKeys: string[];
  }> = [
    {
      key: "bonus",
      type: "BONUS",
      dateKeys: ["xbDate", "sortDate", "recordDate"],
    },
    {
      key: "dividend",
      type: "DIVIDEND",
      dateKeys: ["xdDate", "sortDate", "recordDate"],
    },
    {
      key: "rights",
      type: "RIGHTS",
      dateKeys: ["xrDate", "exDate", "sortDate", "recordDate"],
    },
    {
      key: "splits",
      type: "SPLIT",
      dateKeys: ["xsDate", "exDate", "sortDate", "recordDate"],
    },
  ];
  for (const ct of corpTypes) {
    const list = Array.isArray(rawCorp[ct.key]) ? rawCorp[ct.key] : [];
    for (const item of list.slice(0, 20)) {
      if (!item || typeof item !== "object") continue;
      let exDate: string | null = null;
      for (const dk of ct.dateKeys) {
        exDate = toIsoDate(item[dk]);
        if (exDate) break;
      }
      if (!exDate) continue;
      const recordDate = toIsoDate(item.recordDate);
      const description = String(item.remarks || item.interimOrFinal || ct.type)
        .trim()
        .slice(0, 500);
      corporateActions.push({
        actionType: ct.type,
        exDate,
        recordDate,
        description,
      });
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
    annuals,
    quarterlies,
    shareholding,
    corporateActions,
    news,
    sampleFinancialKeys,
    sampleShareholdingKeys,
  };
}

const indianApiOrigins = new Set([
  "https://stock.indianapi.in",
  "https://dev.indianapi.in",
  "https://analyst.indianapi.in",
  "https://pro.indianapi.in",
]);

const INDIAN_API_SYMBOL_ALIASES: Record<string, string> = {
  ZOMATO: "ETERNAL",
};

export function verifyIndianApiIdentity(
  company: {
    nse_symbol: string | null;
    bse_code: string | null;
    isin: string | null;
  },
  apiSym: string,
  payload: Record<string, unknown>,
): void {
  const profile = (
    payload.companyProfile && typeof payload.companyProfile === "object"
      ? payload.companyProfile
      : null
  ) as Record<string, unknown> | null;
  const providerNse = profile
    ? String(profile.exchangeCodeNse ?? "")
        .trim()
        .toUpperCase()
    : "";
  const providerBse = profile
    ? String(profile.exchangeCodeBse ?? "").trim()
    : "";
  const providerIsin = profile
    ? String(profile.isInId ?? profile.isin ?? "")
        .trim()
        .toUpperCase()
    : "";
  const expectedNse = company.nse_symbol
    ? company.nse_symbol.trim().toUpperCase()
    : "";
  const expectedBse = company.bse_code ? company.bse_code.trim() : "";
  const expectedIsin = company.isin ? company.isin.trim().toUpperCase() : "";

  if (expectedNse) {
    if (providerNse !== apiSym && providerNse !== expectedNse) {
      throw new Error("IndianAPI did not confirm the requested NSE symbol.");
    }
  } else if (expectedBse) {
    if (providerBse !== expectedBse) {
      throw new Error("IndianAPI did not confirm the requested BSE code.");
    }
  } else {
    throw new Error(
      "Company has neither NSE symbol nor BSE code for identity verification.",
    );
  }
  if (expectedIsin && providerIsin && providerIsin !== expectedIsin) {
    throw new Error("IndianAPI ISIN did not match company ISIN.");
  }
}

export async function syncCompanyFromIndianApi(
  symbol: string,
  options: { probeOnly?: boolean; skipMvRefresh?: boolean } = {},
): Promise<IndianApiSyncResult> {
  const apiKey = configuredIndianApiKey();
  if (!apiKey) throw new IndianApiAccessError("stock", null);

  const cleanSym = symbol.trim().toUpperCase();
  const apiSym = INDIAN_API_SYMBOL_ALIASES[cleanSym] || cleanSym;
  const compRes = await pool.query<{
    id: number;
    symbol: string;
    about: string | null;
    industry: string;
    sector: string;
    nse_symbol: string | null;
    bse_code: string | null;
    isin: string | null;
  }>(
    `SELECT id, symbol, about, industry, sector, nse_symbol, bse_code, isin FROM companies WHERE symbol = $1`,
    [cleanSym],
  );
  if (compRes.rows.length === 0) {
    throw new Error(`Company '${cleanSym}' not found in companies table.`);
  }
  const company = compRes.rows[0]!;

  const origin = (
    process.env.INDIAN_API_BASE_URL || "https://stock.indianapi.in"
  )
    .trim()
    .replace(/\/$/, "");
  if (!indianApiOrigins.has(origin))
    throw new Error("IndianAPI origin is not an approved plan host.");
  const url = new URL("/stock", origin);
  url.searchParams.set("symbol", apiSym);
  const res = await boundedFetch(url, {
    headers: { "X-Api-Key": apiKey, Accept: "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw new IndianApiAccessError("stock", res.status);
  const result: unknown = await res.json();
  if (
    !result ||
    typeof result !== "object" ||
    Array.isArray(result) ||
    "error" in result
  ) {
    throw new Error("IndianAPI did not return company data.");
  }
  const payload = result as Record<string, unknown>;
  verifyIndianApiIdentity(company, apiSym, payload);
  const topKeys = Object.keys(payload);
  const parsed = parseIndianApiPayload(payload);

  if (options.probeOnly) {
    const firstFin = Array.isArray(payload.financials)
      ? payload.financials[0]
      : null;
    const firstInc = Array.isArray(firstFin?.stockFinancialMap?.INC)
      ? firstFin.stockFinancialMap.INC.slice(0, 12)
      : [];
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
      ...(firstFin
        ? {
            debugFirstFin: {
              Type: firstFin.Type,
              FiscalYear: firstFin.FiscalYear,
              EndDate: firstFin.EndDate,
              StatementDate: firstFin.StatementDate,
              incSample: firstInc,
            },
          }
        : {}),
    } as IndianApiSyncResult;
  }

  let companyUpdated = false;
  const resolvedSector = resolveCanonicalSector(
    company.sector,
    parsed.industry || company.industry,
  );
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
           current_price = CASE WHEN (current_price IS NULL OR current_price <= 0) AND $8::numeric > 0 THEN $8::numeric ELSE current_price END,
           high_52w = CASE WHEN $9::numeric > 0 THEN GREATEST(high_52w, $9::numeric) ELSE high_52w END,
           low_52w = CASE WHEN $10::numeric > 0 AND (low_52w <= 0 OR $10::numeric < low_52w) THEN $10::numeric ELSE low_52w END,
           market_cap = CASE WHEN $11::numeric > 0 AND (market_cap IS NULL OR market_cap <= 0) THEN $11::numeric ELSE market_cap END,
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
      ],
    );
    companyUpdated = true;
  }

  const annualsUpserted = await upsertIndianApiStatements(
    company.id,
    parsed.annuals,
    "annual",
  );
  const quarterliesUpserted = await upsertIndianApiStatements(
    company.id,
    parsed.quarterlies,
    "quarterly",
  );

  let shareholdingUpserted = 0;
  for (const sh of parsed.shareholding) {
    if (sh.fii <= 0 && sh.dii <= 0 && sh.promoter <= 0) continue;
    // The provider's public-category semantics are not verified. Preserve a
    // separately labelled raw row only when no quarter record exists. Never
    // merge positive components into an exchange/issuer record or evidence.
    const inserted = await pool.query(
      `INSERT INTO shareholding_patterns (
         company_id, quarter_end, quarter_name,
         promoter_holding, fii_holding, dii_holding, government_holding, public_holding,source,as_of
       ) VALUES ($1, $2::date, $3, $4, $5, $6, $7, $8,'INDIANAPI_UNVERIFIED',$2::date)
       ON CONFLICT (company_id, quarter_end) DO NOTHING`,
      [
        company.id,
        sh.quarterEnd,
        sh.quarterName,
        sh.promoter,
        sh.fii,
        sh.dii,
        sh.govt,
        sh.pub,
      ],
    );
    shareholdingUpserted += inserted.rowCount || 0;
  }

  let documentsInserted = 0;
  // Remove any previously inserted relative-path URLs that cannot resolve externally
  await pool.query(
    `DELETE FROM documents_and_filings WHERE company_id = $1 AND url NOT LIKE 'http%'`,
    [company.id],
  );
  const hasMarketNews = Boolean(
    (
      await pool.query<{ ok: boolean }>(
        `SELECT to_regclass('public.market_news') IS NOT NULL AS ok`,
      )
    ).rows[0]?.ok,
  );
  if (hasMarketNews) {
    for (const n of parsed.news) {
      if (!n.url || !/^https?:\/\//i.test(n.url)) continue;
      const cat = /result|q[1-4]|quarter|earnings|profit|revenue/i.test(n.title)
        ? "EARNINGS"
        : /dividend|split|bonus|buyback|board|agm|merger|acquir/i.test(n.title)
          ? "CORPORATE_ACTION"
          : "MARKET";
      const ins = await pool.query(
        `INSERT INTO market_news (company_id, symbol, category, title, source_name, published_at, url)
         VALUES ($1, $2, $3, $4, 'INDIAN_API', $5::date, $6)
         ON CONFLICT (url) DO NOTHING`,
        [company.id, cleanSym, cat, n.title.slice(0, 290), n.date, n.url],
      );
      if ((ins.rowCount ?? 0) > 0) documentsInserted++;
    }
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
    priceBarsUpserted: 0,
    companyUpdated,
    sampleFinancialKeys: parsed.sampleFinancialKeys,
    sampleShareholdingKeys: parsed.sampleShareholdingKeys,
  };
}
