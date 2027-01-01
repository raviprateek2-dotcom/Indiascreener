import "dotenv/config";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import { z } from "zod";
import { ExactDecimal } from "../../src/screener/domain/decimal.js";

const { Pool } = pg;

type FieldStatus =
  | "OK"
  | "MISSING"
  | "EMPTY"
  | "PLACEHOLDER"
  | "STALE"
  | "MISMATCH"
  | "SUSPECT_SYNTHETIC"
  | "UNVERIFIABLE";

type Severity = "Critical" | "High" | "Medium" | "Low";

interface AuditRow {
  symbol: string;
  sector: string;
  field: string;
  dimension: "Accuracy" | "Completeness" | "Freshness" | "Consistency";
  status: FieldStatus;
  severity: Severity | "None";
  observed: string;
  expected: string;
  source: string;
  evidence: string;
}

interface CompanyDbRow {
  id: number;
  symbol: string;
  name: string;
  isin: string;
  bse_code: string | null;
  nse_symbol: string | null;
  sector: string;
  industry: string;
  current_price: string;
  high_52w: string;
  low_52w: string;
  market_cap: string;
  shares_outstanding: string;
  updated_at: string;
  created_at: string;
}

const API_ORIGIN =
  process.env.AUDIT_API_ORIGIN || "https://rea-screener.vercel.app";
const CONCURRENCY = 5;
const AUDIT_DIR = path.resolve(process.env.WS1_AUDIT_OUTPUT_DIR || "audit");
const RAW_DIR = path.join(AUDIT_DIR, "raw");
const CHECKPOINT_PATH = path.join(RAW_DIR, "checkpoint.jsonl");

const calendarDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const positiveDecimal = z
  .string()
  .regex(/^\d+(?:\.\d+)?$/)
  .refine((value) => new ExactDecimal(value).isPositive());
const priceReferenceSchema = z.object({
  venue: z.literal("NSE"),
  series: z.literal("EQ"),
  session: calendarDate,
  sourceUrl: z.string(),
  archiveSha256: z.string().regex(/^[a-f0-9]{64}$/),
  records: z
    .array(
      z.object({
        symbol: z.string().min(1),
        isin: z.string().regex(/^IN[A-Z0-9]{10}$/),
        date: calendarDate,
        close: positiveDecimal,
      }),
    )
    .min(1),
});

function readPriceReference(file: string) {
  const bytes = fs.readFileSync(file);
  const reference = priceReferenceSchema.parse(
    JSON.parse(bytes.toString("utf8")),
  );
  const archiveName = `BhavCopy_NSE_CM_0_0_0_${reference.session.replaceAll("-", "")}_F_0000.csv.zip`;
  if (
    reference.sourceUrl !==
    `https://nsearchives.nseindia.com/content/cm/${archiveName}`
  ) {
    throw new Error(
      "Price reference must identify the final NSE cash-market archive for its session.",
    );
  }
  const matches = new Map(reference.records.map((row) => [row.symbol, row]));
  const isins = new Set(reference.records.map((row) => row.isin));
  if (
    matches.size !== reference.records.length ||
    isins.size !== reference.records.length ||
    reference.records.some((row) => row.date !== reference.session)
  ) {
    throw new Error(
      "Price reference records must have distinct symbols and ISINs from the declared session.",
    );
  }
  return {
    ...reference,
    matches,
    manifestSha256: createHash("sha256").update(bytes).digest("hex"),
  };
}

function ensureDirs() {
  fs.mkdirSync(RAW_DIR, { recursive: true });
}

function csvEscape(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  return `"${s.replace(/"/g, '""')}"`;
}

async function fetchWithRetry(
  url: string,
  retries = 3,
): Promise<{ ok: boolean; status: number; json: any; ms: number }> {
  let attempt = 0;
  while (attempt <= retries) {
    const start = Date.now();
    try {
      const res = await fetch(url, { headers: { Accept: "application/json" } });
      const ms = Date.now() - start;
      if (res.status === 429 || res.status >= 500) {
        attempt++;
        await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt)));
        continue;
      }
      const text = await res.text();
      let json: any = null;
      try {
        json = JSON.parse(text);
      } catch {
        json = { rawText: text.slice(0, 200) };
      }
      return { ok: res.ok, status: res.status, json, ms };
    } catch (err) {
      attempt++;
      if (attempt > retries) {
        return {
          ok: false,
          status: 0,
          json: { error: String(err) },
          ms: Date.now() - start,
        };
      }
      await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt)));
    }
  }
  return { ok: false, status: 0, json: null, ms: 0 };
}

function scanRepoForSyntheticPatterns(): Array<{
  file: string;
  line: number;
  pattern: string;
  snippet: string;
}> {
  const hits: Array<{
    file: string;
    line: number;
    pattern: string;
    snippet: string;
  }> = [];
  const roots = [
    "src/screener/client",
    "apps/web/src",
    "src/screener/analytics",
    "src/screener/ingestion",
  ];
  const patterns: Array<[string, RegExp]> = [
    ["Math.random", /Math\.random\s*\(/],
    ["faker", /\bfaker\b/i],
    ["placeholder_text", /\b(Lorem ipsum|Company X|TBD)\b/i],
    ["synthetic_source_tag", /SYNTHETIC_UNIVERSE/],
    ["generic_pros_fallback", /Company has steady operational history/],
  ];

  function walk(dir: string) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === "node_modules" || entry.name === ".next") continue;
        walk(full);
      } else if (/\.(ts|tsx|js|html)$/.test(entry.name)) {
        const lines = fs.readFileSync(full, "utf8").split(/\r?\n/);
        lines.forEach((lineText, idx) => {
          for (const [label, rx] of patterns) {
            if (rx.test(lineText)) {
              hits.push({
                file: path.relative(process.cwd(), full).replace(/\\/g, "/"),
                line: idx + 1,
                pattern: label,
                snippet: lineText.trim().slice(0, 120),
              });
            }
          }
        });
      }
    }
  }
  roots.forEach((r) => walk(path.resolve(process.cwd(), r)));
  return hits;
}

function isFinancialSector(sector: string): boolean {
  return /bank|nbfc|financ|insur/i.test(sector);
}

function classifyUniverseTag(c: CompanyDbRow): string {
  const name = c.name.toUpperCase();
  if (/\bREIT\b/.test(name)) return "REIT";
  if (/\bINVIT\b/.test(name)) return "INVIT";
  if (/\bETF\b/.test(name)) return "ETF";
  if (/\bSME\b/.test(name)) return "SME";
  if (Number(c.current_price) <= 0 || Number(c.market_cap) <= 0)
    return "INACTIVE_OR_NO_PRICE";
  return "MAINBOARD_ACTIVE";
}

function benfordExpected(d: number): number {
  return Math.log10(1 + 1 / d);
}

async function main() {
  const args = process.argv.slice(2);
  const pilotArg = args.find((a) => a.startsWith("--pilot="));
  const isFull = args.includes("--full");
  const pilotLimit = pilotArg
    ? Number(pilotArg.split("=")[1])
    : isFull
      ? Infinity
      : 50;
  const resetCheckpoint = args.includes("--reset");

  if (pilotArg && (!Number.isSafeInteger(pilotLimit) || pilotLimit < 1)) {
    throw new Error("--pilot requires a positive integer.");
  }
  const priceReference = process.env.WS1_PRICE_REFERENCE
    ? readPriceReference(process.env.WS1_PRICE_REFERENCE)
    : null;

  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_URL?.includes("localhost")
      ? false
      : { rejectUnauthorized: false },
  });

  // Ensure read-only queries only
  const client = await pool.connect();
  await client.query("SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY");

  console.log(
    `[WS1] Enumerating live universe from ${API_ORIGIN}/api/v1/companies...`,
  );
  const fetchUniversePage = async (page: number) => {
    const result = await fetchWithRetry(
      `${API_ORIGIN}/api/v1/companies?limit=100&page=${page}&sortBy=market_cap&sortOrder=DESC`,
    );
    const body = result.json;
    if (
      !result.ok ||
      body?.page !== page ||
      !Number.isSafeInteger(body.total) ||
      body.total < 1 ||
      body.totalPages !== Math.ceil(body.total / 100) ||
      !Array.isArray(body.companies) ||
      body.companies.length !== Math.min(100, body.total - (page - 1) * 100) ||
      body.companies.some(
        (company: { symbol?: unknown } | null) =>
          typeof company?.symbol !== "string" || !company.symbol.trim(),
      )
    ) {
      throw new Error(
        `Company directory page ${page} is incomplete or invalid (HTTP ${result.status}).`,
      );
    }
    return body;
  };
  const firstPage = await fetchUniversePage(1);
  const totalPages = firstPage.totalPages;
  const liveRows: any[] = [...firstPage.companies];
  for (let p = 2; p <= totalPages; p += CONCURRENCY) {
    const batch = [];
    for (let j = p; j < p + CONCURRENCY && j <= totalPages; j++) {
      batch.push(fetchUniversePage(j));
    }
    const resBatch = await Promise.all(batch);
    for (const page of resBatch) {
      if (page.total !== firstPage.total) {
        throw new Error(
          "Company directory total changed while enumerating pages.",
        );
      }
      liveRows.push(...page.companies);
    }
  }

  const allCompanies: CompanyDbRow[] = liveRows.map((r, idx) => ({
    id: idx + 1,
    symbol: String(r.symbol || ""),
    name: String(r.name || ""),
    isin: String(r.isin || ""),
    bse_code: r.bse_code ?? null,
    nse_symbol: r.nse_symbol ?? null,
    sector: String(r.sector || "Unknown"),
    industry: String(r.industry || "Unknown"),
    current_price: String(r.current_price ?? 0),
    high_52w: String(r.high_52w ?? 0),
    low_52w: String(r.low_52w ?? 0),
    market_cap: String(r.market_cap ?? 0),
    shares_outstanding: String(r.shares_outstanding ?? 0),
    updated_at: String(r.updated_at || ""),
    created_at: String(r.created_at || ""),
  }));

  const localDbCount = await client.query<{ cnt: string }>(
    "SELECT COUNT(*)::text AS cnt FROM companies",
  );
  const localSyntheticCount = await client.query<{ cnt: string }>(
    "SELECT COUNT(*)::text AS cnt FROM companies WHERE symbol ~ '^[A-Z-]{3,6}[0-9]{3,4}$'",
  );
  console.log(
    `[WS1] Live API universe: ${allCompanies.length} rows | Local DB: ${localDbCount.rows[0]?.cnt} rows (synthetic-pattern tickers: ${localSyntheticCount.rows[0]?.cnt})`,
  );

  const finMetaByCompany = new Map<
    number,
    { cnt: number; latest_period: string; latest_source: string }
  >();

  // Universe reconciliation
  const seenSymbols = new Map<string, number>();
  const seenIsins = new Map<string, number>();
  const invalidIsins: string[] = [];
  const dupSymbols: string[] = [];
  const dupIsins: string[] = [];
  const tagCounts: Record<string, number> = {};

  for (const c of allCompanies) {
    seenSymbols.set(c.symbol, (seenSymbols.get(c.symbol) || 0) + 1);
    const tag = classifyUniverseTag(c);
    tagCounts[tag] = (tagCounts[tag] || 0) + 1;
  }
  for (const [k, v] of seenSymbols) if (v > 1) dupSymbols.push(k);

  // Stratified sample selection if pilot
  let targetCompanies: CompanyDbRow[] = [];
  if (priceReference && Number.isFinite(pilotLimit)) {
    const directory = new Map(
      allCompanies.map((company) => [company.symbol, company]),
    );
    if (priceReference.records.length < pilotLimit) {
      throw new Error(
        `Price reference contains fewer than ${pilotLimit} pilot listings.`,
      );
    }
    targetCompanies = priceReference.records
      .slice(0, pilotLimit)
      .map(({ symbol }) => {
        const company = directory.get(symbol);
        if (!company)
          throw new Error(
            `Company directory is missing price-reference symbol ${symbol}.`,
          );
        return company;
      });
  } else if (Number.isFinite(pilotLimit) && pilotLimit < allCompanies.length) {
    const active = allCompanies.filter(
      (c) => Number(c.current_price) > 0 && Number(c.market_cap) > 0,
    );
    const inactive = allCompanies.filter(
      (c) => Number(c.current_price) <= 0 || Number(c.market_cap) <= 0,
    );
    const banks = active
      .filter((c) => isFinancialSector(c.sector))
      .slice(0, 10);
    const topLarge = active
      .filter((c) => !isFinancialSector(c.sector))
      .slice(0, 15);
    const mid = active.slice(
      Math.floor(active.length * 0.35),
      Math.floor(active.length * 0.35) + 10,
    );
    const small = active.slice(Math.max(0, active.length - 10));
    const limited = inactive.slice(0, 5);
    const seen = new Set<string>();
    for (const c of [...topLarge, ...banks, ...mid, ...small, ...limited]) {
      if (!seen.has(c.symbol)) {
        seen.add(c.symbol);
        targetCompanies.push(c);
      }
    }
    targetCompanies = targetCompanies.slice(0, pilotLimit);
  } else {
    targetCompanies = allCompanies;
  }

  console.log(
    `[WS1] Universe: ${allCompanies.length} DB rows. Auditing ${targetCompanies.length} companies (origin: ${API_ORIGIN})...`,
  );

  if (dupSymbols.length > 0) {
    throw new Error(
      `Company directory pagination returned ${dupSymbols.length} duplicate symbols.`,
    );
  }
  ensureDirs();
  if (resetCheckpoint && fs.existsSync(CHECKPOINT_PATH)) {
    fs.unlinkSync(CHECKPOINT_PATH);
  }

  // Load checkpoint
  const completedMap = new Map<string, any>();
  if (fs.existsSync(CHECKPOINT_PATH)) {
    const lines = fs
      .readFileSync(CHECKPOINT_PATH, "utf8")
      .split(/\r?\n/)
      .filter(Boolean);
    for (const ln of lines) {
      try {
        const obj = JSON.parse(ln);
        if (obj.symbol) completedMap.set(obj.symbol, obj);
      } catch {
        // skip corrupt line
      }
    }
  }

  const pending = targetCompanies.filter((c) => !completedMap.has(c.symbol));
  console.log(
    `[WS1] Checkpoint has ${completedMap.size} cached; ${pending.length} remaining to crawl.`,
  );

  let cursor = 0;
  async function worker() {
    while (cursor < pending.length) {
      const idx = cursor++;
      const comp = pending[idx]!;
      const url = `${API_ORIGIN}/api/v1/companies/${encodeURIComponent(comp.symbol)}?reporting=consolidated`;
      const res = await fetchWithRetry(url);
      const record = {
        symbol: comp.symbol,
        ok: res.ok,
        status: res.status,
        ms: res.ms,
        payload: res.ok ? res.json : null,
        error: res.ok ? null : res.json,
        crawled_at: new Date().toISOString(),
      };
      if (!res.ok) {
        fs.writeFileSync(
          path.join(RAW_DIR, `fail_${comp.symbol}.json`),
          JSON.stringify(record, null, 2),
        );
      }
      fs.appendFileSync(CHECKPOINT_PATH, JSON.stringify(record) + "\n");
      completedMap.set(comp.symbol, record);
      if ((idx + 1) % 25 === 0 || idx + 1 === pending.length) {
        console.log(`[WS1] Progress: ${idx + 1}/${pending.length} crawled`);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  // Frontend endpoints & staleness scan
  const [statusApi, indicesApi, feedApi, dealsApi, sectorsApi, screenerApi] =
    await Promise.all([
      fetchWithRetry(`${API_ORIGIN}/api/v1/status`),
      fetchWithRetry(`${API_ORIGIN}/api/v1/companies/market/indices`),
      fetchWithRetry(`${API_ORIGIN}/api/v1/feed?limit=10`),
      fetchWithRetry(`${API_ORIGIN}/api/v1/companies/intel/bulk-deals`),
      fetchWithRetry(`${API_ORIGIN}/api/v1/companies/sectors/all`),
      fetchWithRetry(`${API_ORIGIN}/api/v1/screener/prebuilt`),
    ]);

  // Analyze every audited company
  const auditRows: AuditRow[] = [];
  const prosTexts = new Map<string, number>();
  const salesFirstDigits = new Array(10).fill(0);
  let totalFirstDigits = 0;
  const companyScores = new Map<
    string,
    { ok: number; fail: number; crit: number }
  >();

  const now = new Date();

  for (const comp of targetCompanies) {
    const rec = completedMap.get(comp.symbol);
    const stat = { ok: 0, fail: 0, crit: 0 };
    const pushRow = (row: Omit<AuditRow, "symbol" | "sector">) => {
      auditRows.push({ symbol: comp.symbol, sector: comp.sector, ...row });
      if (row.status === "OK") stat.ok++;
      else if (row.status !== "UNVERIFIABLE") stat.fail++;
      if (row.severity === "Critical") stat.crit++;
    };

    if (!rec || !rec.ok || !rec.payload?.company) {
      pushRow({
        field: "api_response",
        dimension: "Completeness",
        status: "MISSING",
        severity: "Critical",
        observed: `HTTP ${rec?.status ?? 0}`,
        expected: "HTTP 200 valid company payload",
        source: "API",
        evidence: "Company detail endpoint failed",
      });
      companyScores.set(comp.symbol, stat);
      continue;
    }

    const p = rec.payload;
    const c = p.company;
    const isinStr = String(c.isin || "").trim();
    if (isinStr) {
      seenIsins.set(isinStr, (seenIsins.get(isinStr) || 0) + 1);
      if (!/^IN[A-Z0-9]{10}$/.test(isinStr)) {
        invalidIsins.push(`${comp.symbol}:${isinStr}`);
      }
    } else {
      invalidIsins.push(`${comp.symbol}:MISSING`);
    }
    const ttm = p.ttmRatios || {};
    const qStmts = Array.isArray(p.quarterlyStatements)
      ? p.quarterlyStatements
      : [];
    const aStmts = Array.isArray(p.annualStatements) ? p.annualStatements : [];
    const sh = Array.isArray(p.shareholding) ? p.shareholding : [];
    const docs = Array.isArray(p.documents) ? p.documents : [];
    const prices = Array.isArray(p.priceHistory) ? p.priceHistory : [];

    const price = Number(c.current_price);
    const mcap = Number(c.market_cap);
    const shares = Number(c.shares_outstanding);
    const high52 = Number(c.high_52w);
    const low52 = Number(c.low_52w);
    const asOfStr = c.as_of ? String(c.as_of).slice(0, 10) : "";
    const latestPriceBar = prices.length > 0 ? prices[prices.length - 1] : null;
    const reference = priceReference?.matches.get(comp.symbol);
    if (reference) {
      const observed = positiveDecimal.safeParse(String(c.current_price ?? ""));
      const expected = reference.close;
      const sameIdentity =
        c.nse_symbol === reference.symbol && isinStr === reference.isin;
      const priceSource =
        Number(latestPriceBar?.close) > 0
          ? latestPriceBar.source
          : c.data_source;
      const comparable =
        sameIdentity &&
        priceSource === "NSE_BHAVCOPY" &&
        asOfStr === reference.date &&
        observed.success;
      const matched =
        comparable && new ExactDecimal(observed.data).minus(expected).isZero();
      pushRow({
        field: "nse_reference_close",
        dimension: "Accuracy",
        status: comparable ? (matched ? "OK" : "MISMATCH") : "UNVERIFIABLE",
        severity: comparable && !matched ? "Critical" : "None",
        observed: String(c.current_price ?? ""),
        expected,
        source: "NSE_BHAVCOPY",
        evidence: comparable
          ? `Exact decimal close for ${reference.symbol} / ${reference.isin} on ${reference.date}`
          : `Requires matching NSE symbol, ISIN, provenance, positive close and trade date; received ${c.nse_symbol ?? "unknown"} / ${isinStr || "unknown"}, ${priceSource ?? "unknown"}, ${asOfStr || "unknown"}`,
      });
    }
    const historyClose = latestPriceBar
      ? {
          trade_date: String(latestPriceBar.date || "").slice(0, 10),
          close: Number(latestPriceBar.close),
        }
      : null;
    const finSource =
      aStmts[aStmts.length - 1]?.source ||
      qStmts[qStmts.length - 1]?.source ||
      "UNKNOWN";
    const finPeriod =
      aStmts[aStmts.length - 1]?.period_end ||
      qStmts[qStmts.length - 1]?.period_end ||
      "";
    const finMeta =
      aStmts.length > 0 || qStmts.length > 0
        ? {
            cnt: aStmts.length + qStmts.length,
            latest_period: String(finPeriod).slice(0, 10),
            latest_source: String(finSource),
          }
        : undefined;
    if (finMeta) finMetaByCompany.set(comp.id, finMeta);

    // Flag SYNTHETIC_UNIVERSE financial statements if present in live API
    if (finMeta && /SYNTHETIC/i.test(finMeta.latest_source)) {
      pushRow({
        field: "financial_source",
        dimension: "Accuracy",
        status: "SUSPECT_SYNTHETIC",
        severity: "Critical",
        observed: finMeta.latest_source,
        expected: "NSE_XBRL or BSE_XBRL",
        source: finMeta.latest_source,
        evidence:
          "Financial statements tagged SYNTHETIC_UNIVERSE in live payload",
      });
    }

    // 1. Consistency: Company price versus price history served by the same API
    if (price <= 0) {
      pushRow({
        field: "current_price",
        dimension: "Completeness",
        status: "EMPTY",
        severity: "Medium",
        observed: String(price),
        expected: "> 0 (active traded equity)",
        source: String(c.data_source || "DB"),
        evidence: "Zero or missing price in DB",
      });
    } else if (
      !historyClose ||
      !Number.isFinite(historyClose.close) ||
      historyClose.close <= 0 ||
      !asOfStr ||
      historyClose.trade_date !== asOfStr
    ) {
      pushRow({
        field: "current_price",
        dimension: "Consistency",
        status: "UNVERIFIABLE",
        severity: "None",
        observed: String(price),
        expected: "Positive API price history close from the same trading day",
        source: String(c.data_source || "DB"),
        evidence: `Company as_of=${asOfStr || "unknown"}, latest history date=${historyClose?.trade_date || "unknown"}`,
      });
    } else {
      const diffPct =
        Math.abs(price - historyClose.close) /
        Math.max(historyClose.close, 0.01);
      pushRow({
        field: "current_price",
        dimension: "Consistency",
        status: diffPct <= 0.005 ? "OK" : "MISMATCH",
        severity: diffPct <= 0.005 ? "None" : "Critical",
        observed: price.toFixed(2),
        expected: historyClose.close.toFixed(2),
        source: "API priceHistory",
        evidence: `Diff ${(diffPct * 100).toFixed(2)}% vs latest price_history (${historyClose.trade_date})`,
      });
    }

    // 2. Freshness: Price as_of date
    if (!asOfStr) {
      pushRow({
        field: "price_as_of",
        dimension: "Freshness",
        status: "MISSING",
        severity: "High",
        observed: "null",
        expected: "Explicit YYYY-MM-DD as_of date",
        source: String(c.data_source || "DB"),
        evidence: "Missing as_of date on company payload",
      });
    } else {
      const ageDays = (now.getTime() - new Date(asOfStr).getTime()) / 86400000;
      pushRow({
        field: "price_as_of",
        dimension: "Freshness",
        status: ageDays <= 4 ? "OK" : "STALE",
        severity: ageDays <= 4 ? "None" : "High",
        observed: asOfStr,
        expected: "<= 1 trading day (<= 4 calendar days)",
        source: String(c.data_source || "DB"),
        evidence: `Age ${ageDays.toFixed(1)} days`,
      });
    }

    // 3. Consistency: 52w range
    if (price > 0 && high52 > 0 && low52 > 0) {
      const inRange = low52 <= price * 1.001 && price <= high52 * 1.001;
      pushRow({
        field: "52w_range",
        dimension: "Consistency",
        status: inRange ? "OK" : "MISMATCH",
        severity: inRange ? "None" : "Critical",
        observed: `${low52} <= ${price} <= ${high52}`,
        expected: "low_52w <= price <= high_52w",
        source: "DB",
        evidence: inRange ? "Valid range" : "Price outside 52-week bounds",
      });
    }

    // 4. Consistency: Market cap ≈ price * shares
    if (price > 0 && shares > 0 && mcap > 0) {
      const expectedMcap = price * shares;
      const diffPct = Math.abs(mcap - expectedMcap) / Math.max(expectedMcap, 1);
      pushRow({
        field: "market_cap",
        dimension: "Consistency",
        status: diffPct <= 0.03 ? "OK" : "MISMATCH",
        severity: diffPct <= 0.03 ? "None" : "Critical",
        observed: mcap.toFixed(2),
        expected: expectedMcap.toFixed(2),
        source: "DB",
        evidence: `Diff ${(diffPct * 100).toFixed(2)}% vs price × shares`,
      });
    } else {
      pushRow({
        field: "market_cap",
        dimension: "Completeness",
        status: "EMPTY",
        severity: "Medium",
        observed: String(mcap),
        expected: "> 0",
        source: "DB",
        evidence: "Missing market_cap or shares_outstanding",
      });
    }

    // 5. Completeness & Freshness: Financials
    if (aStmts.length === 0 && qStmts.length === 0) {
      pushRow({
        field: "financial_statements",
        dimension: "Completeness",
        status: "MISSING",
        severity: "Medium",
        observed: "0 statements",
        expected: ">= 1 XBRL statement",
        source: finMeta?.latest_source || "NONE",
        evidence: "No annual or quarterly statements in DB",
      });
    } else {
      pushRow({
        field: "financial_statements",
        dimension: "Completeness",
        status: "OK",
        severity: "None",
        observed: `${qStmts.length}Q / ${aStmts.length}A`,
        expected: "Available",
        source: finMeta?.latest_source || "XBRL",
        evidence: `Latest period ${finMeta?.latest_period || "unknown"}`,
      });
      // Check BS identity & Benford first digit on latest annual
      const latestA = aStmts[aStmts.length - 1];
      if (latestA) {
        const assets = Number(latestA.total_assets || 0);
        const liab = Number(latestA.total_liabilities || 0);
        if (assets > 0 && liab > 0) {
          const bsDiff = Math.abs(assets - liab) / assets;
          pushRow({
            field: "balance_sheet_identity",
            dimension: "Consistency",
            status: bsDiff <= 0.02 ? "OK" : "MISMATCH",
            severity: bsDiff <= 0.02 ? "None" : "Critical",
            observed: `${assets} vs ${liab}`,
            expected: "total_assets ≈ total_liabilities (<=2%)",
            source: String(latestA.source || "XBRL"),
            evidence: `Diff ${(bsDiff * 100).toFixed(2)}%`,
          });
        }
        const salesAbs = Math.abs(Number(latestA.sales || 0));
        if (salesAbs >= 1) {
          const firstDigit = Number(String(salesAbs).replace(/^0+\.?/, "")[0]);
          if (firstDigit >= 1 && firstDigit <= 9) {
            salesFirstDigits[firstDigit]++;
            totalFirstDigits++;
          }
        }
      }
    }

    // 6. Consistency: Shareholding sum ≈ 100%
    if (sh.length > 0) {
      const latestSh = sh[sh.length - 1];
      const sum =
        Number(latestSh.promoter_holding || 0) +
        Number(latestSh.public_holding || 0) +
        Number(latestSh.government_holding || 0);
      const validSum = sum >= 97 && sum <= 103;
      pushRow({
        field: "shareholding_sum",
        dimension: "Consistency",
        status: validSum ? "OK" : "MISMATCH",
        severity: validSum ? "None" : "Medium",
        observed: sum.toFixed(2),
        expected: "97% - 103%",
        source: "NSE_SHP",
        evidence: `Quarter ${latestSh.quarter_name || ""}`,
      });
    } else {
      pushRow({
        field: "shareholding",
        dimension: "Completeness",
        status: "MISSING",
        severity: "Medium",
        observed: "0 quarters",
        expected: ">= 1 quarter",
        source: "NSE_SHP",
        evidence: "No shareholding pattern records",
      });
    }

    // 7. Synthetic detection: Generic Pros/Cons & Altman on Banks
    const pros: string[] = Array.isArray(p.prosAndCons?.pros)
      ? p.prosAndCons.pros
      : [];
    for (const pr of pros) {
      prosTexts.set(pr, (prosTexts.get(pr) || 0) + 1);
      if (/steady operational history/i.test(pr)) {
        pushRow({
          field: "pros_cons",
          dimension: "Completeness",
          status: "PLACEHOLDER",
          severity: "Low",
          observed: pr,
          expected: "Metric-cited rule or omitted",
          source: "prosCons.ts",
          evidence: "Generic fallback Pro string detected",
        });
      }
    }

    if (
      isFinancialSector(comp.sector) &&
      p.forensicScorecard?.altmanZScore != null
    ) {
      pushRow({
        field: "altman_z_on_financial",
        dimension: "Consistency",
        status: "MISMATCH",
        severity: "High",
        observed: String(p.forensicScorecard.altmanZScore),
        expected: "Omitted / N/A for Banks & NBFCs",
        source: "forensics",
        evidence: `Altman Z-Score applied to ${comp.sector} sector`,
      });
    }

    // 8. Price history completeness
    if (prices.length === 0 && price > 0) {
      pushRow({
        field: "price_history",
        dimension: "Completeness",
        status: "MISSING",
        severity: "Medium",
        observed: "0 rows",
        expected: ">= 1 price_history row",
        source: "NSE_BHAVCOPY",
        evidence: "Missing chart series",
      });
    } else if (prices.length > 0) {
      pushRow({
        field: "price_history",
        dimension: "Completeness",
        status: "OK",
        severity: "None",
        observed: `${prices.length} bars`,
        expected: ">= 1 bar",
        source: "NSE_BHAVCOPY",
        evidence: "Price history present",
      });
    }

    // Documents check
    if (docs.length === 0) {
      pushRow({
        field: "documents",
        dimension: "Completeness",
        status: "MISSING",
        severity: "Low",
        observed: "0 docs",
        expected: ">= 1 exchange filing",
        source: "EXCHANGE_FILINGS",
        evidence: "No indexed exchange filings",
      });
    }

    // Check P/E <= 0 EPS rule
    if (ttm.pe_ratio != null && Number(ttm.pe_ratio) < 0) {
      pushRow({
        field: "pe_ratio",
        dimension: "Consistency",
        status: "MISMATCH",
        severity: "High",
        observed: String(ttm.pe_ratio),
        expected: "N/M when EPS <= 0",
        source: "ratios.ts",
        evidence: "Negative P/E displayed instead of N/M",
      });
    }

    companyScores.set(comp.symbol, stat);
  }
  for (const [k, v] of seenIsins) if (v > 1) dupIsins.push(k);

  // Compute Locked Data Integrity Score
  const dims = [
    "Accuracy",
    "Completeness",
    "Freshness",
    "Consistency",
  ] as const;
  const weights = {
    Accuracy: 0.35,
    Completeness: 0.25,
    Freshness: 0.25,
    Consistency: 0.15,
  };
  const dimensionResults = dims.map((d) => {
    const sub = auditRows.filter(
      (r) => r.dimension === d && r.status !== "UNVERIFIABLE",
    );
    const passed = sub.filter((r) => r.status === "OK").length;
    return {
      name: d,
      rate: sub.length > 0 ? passed / sub.length : null,
      checked: sub.length,
      weight: weights[d],
    };
  });
  const rawScore = dimensionResults.some(({ rate }) => rate === null)
    ? null
    : 100 *
      dimensionResults.reduce(
        (score, { rate, weight }) => score + weight * (rate ?? 0),
        0,
      );
  const criticalCount = auditRows.filter(
    (r) => r.severity === "Critical",
  ).length;
  const highCount = auditRows.filter((r) => r.severity === "High").length;
  const mediumCount = auditRows.filter((r) => r.severity === "Medium").length;
  const lowCount = auditRows.filter((r) => r.severity === "Low").length;
  const finalScore =
    rawScore !== null && criticalCount > 0 ? Math.min(60, rawScore) : rawScore;
  const scoreText =
    finalScore === null ? "Unavailable" : `${finalScore.toFixed(1)} / 100`;
  const dimensionText = (rate: number | null, checked: number) =>
    rate === null
      ? "Unavailable (0 checks)"
      : `${(rate * 100).toFixed(1)}% (${checked} checks)`;
  const referenceRows = auditRows.filter(
    (row) => row.field === "nse_reference_close",
  );
  const referenceMatches = referenceRows.filter(
    (row) => row.status === "OK",
  ).length;
  const referenceMismatches = referenceRows.filter(
    (row) => row.status === "MISMATCH",
  ).length;
  const referenceInScope = priceReference
    ? targetCompanies.filter((company) =>
        priceReference.matches.has(company.symbol),
      ).length
    : 0;

  // Repo synthetic scan
  const repoHits = scanRepoForSyntheticPatterns();

  // Write CSV: audit/company_field_audit.csv
  const csvHeader = [
    "company",
    "sector",
    "field",
    "dimension",
    "status",
    "severity",
    "observed",
    "expected",
    "source",
    "evidence",
  ]
    .map(csvEscape)
    .join(",");
  const csvLines = auditRows.map((r) =>
    [
      r.symbol,
      r.sector,
      r.field,
      r.dimension,
      r.status,
      r.severity,
      r.observed,
      r.expected,
      r.source,
      r.evidence,
    ]
      .map(csvEscape)
      .join(","),
  );
  fs.writeFileSync(
    path.join(AUDIT_DIR, "company_field_audit.csv"),
    [csvHeader, ...csvLines].join("\n"),
    "utf8",
  );

  // 100-company stratified human verification sample
  const activeAll = allCompanies.filter(
    (c) => Number(c.current_price) > 0 && Number(c.market_cap) > 0,
  );
  const sampleBanks = activeAll
    .filter((c) => isFinancialSector(c.sector))
    .slice(0, 15);
  const sampleSmall = activeAll.slice(Math.max(0, activeAll.length - 15));
  const sampleRecent = activeAll
    .filter((c) => (finMetaByCompany.get(c.id)?.cnt || 0) <= 4)
    .slice(0, 15);
  const sampleCore = activeAll
    .filter((c) => !isFinancialSector(c.sector))
    .slice(0, 55);
  const humanSet = new Map<string, CompanyDbRow>();
  for (const c of [
    ...sampleBanks,
    ...sampleSmall,
    ...sampleRecent,
    ...sampleCore,
  ]) {
    if (humanSet.size < 100) humanSet.set(c.symbol, c);
  }
  const humanRows = Array.from(humanSet.values()).map((c) =>
    [
      c.symbol,
      c.name,
      c.isin,
      c.sector,
      c.current_price,
      c.market_cap,
      finMetaByCompany.get(c.id)?.latest_period || "NONE",
      "",
      "",
      "",
    ]
      .map(csvEscape)
      .join(","),
  );
  fs.writeFileSync(
    path.join(AUDIT_DIR, "human_sample_100.csv"),
    [
      "symbol,name,isin,sector,observed_price,observed_mcap_cr,latest_xbrl_period,filing_verified_price,filing_verified_pat,reviewer_notes",
      ...humanRows,
    ].join("\n"),
    "utf8",
  );

  // Worst 50 companies
  const worst50 = Array.from(companyScores.entries())
    .sort((a, b) => b[1].crit - a[1].crit || b[1].fail - a[1].fail)
    .slice(0, 50);

  // Benford summary
  const benfordSummary =
    totalFirstDigits > 0
      ? Array.from({ length: 9 }, (_, i) => {
          const d = i + 1;
          const obs = ((salesFirstDigits[d] / totalFirstDigits) * 100).toFixed(
            1,
          );
          const exp = (benfordExpected(d) * 100).toFixed(1);
          return `Digit ${d}: observed ${obs}% vs Benford ${exp}%`;
        }).join(" | ")
      : "Insufficient annual sales rows";

  const summaryMd = `# WS1 Data Integrity Audit Summary
Generated: ${new Date().toISOString()}
Mode: ${Number.isFinite(pilotLimit) ? `Pilot (${targetCompanies.length} companies)` : `Full Universe (${targetCompanies.length} companies)`}
API Origin: ${API_ORIGIN}
${
  priceReference
    ? `NSE close reference: ${priceReference.sourceUrl}
Reference manifest SHA-256: ${priceReference.manifestSha256}
Declared archive SHA-256: ${priceReference.archiveSha256}
Reference coverage: ${referenceMatches} exact, ${referenceMismatches} mismatched, ${referenceInScope - referenceMatches - referenceMismatches} unverified out of ${referenceInScope} in-scope listings.
`
    : ""
}

## 1. Locked Data Integrity Score
- **Final Score**: **${scoreText}** ${rawScore !== null && rawScore > 60 && criticalCount > 0 ? `(Capped at 60.0 from raw ${rawScore.toFixed(1)} due to ${criticalCount} open Critical defects)` : ""}
${dimensionResults.map(({ name, rate, checked, weight }) => `- **${name}** (${Math.round(weight * 100)}%): ${dimensionText(rate, checked)}`).join("\n")}

## 2. Defect Counts by Severity
- **Critical**: ${criticalCount}
- **High**: ${highCount}
- **Medium**: ${mediumCount}
- **Low**: ${lowCount}

## 3. Universe Reconciliation
- **DB Total Rows**: ${allCompanies.length}
- **Universe Tags**: ${JSON.stringify(tagCounts)}
- **Duplicate Symbols**: ${dupSymbols.length}
- **Duplicate ISINs**: ${dupIsins.length}
- **Invalid ISIN Format**: ${invalidIsins.length}

## 4. Frontend & Endpoint Checks
- \`/api/v1/status\`: HTTP ${statusApi.status} (overall_status: ${statusApi.json?.overall_status ?? "ERR"})
- \`/api/v1/companies/market/indices\`: HTTP ${indicesApi.status} (${indicesApi.json?.indices?.length ?? 0} indices)
- \`/api/v1/feed\`: HTTP ${feedApi.status} (${Array.isArray(feedApi.json) ? feedApi.json.length : 0} items)
- \`/api/v1/companies/intel/bulk-deals\`: HTTP ${dealsApi.status} (${Array.isArray(dealsApi.json) ? dealsApi.json.length : 0} deals)
- \`/api/v1/companies/sectors/all\`: HTTP ${sectorsApi.status} (${Array.isArray(sectorsApi.json) ? sectorsApi.json.length : 0} sectors)
- \`/api/v1/screener/prebuilt\`: HTTP ${screenerApi.status} (${Array.isArray(screenerApi.json) ? screenerApi.json.length : 0} screens)

## 5. Synthetic-Data & Static Bundle Scan
- **Benford's Law (Annual Sales First Digit, n=${totalFirstDigits})**: ${benfordSummary}
- **Repo Static Pattern Hits (${repoHits.length})**:
${repoHits
  .slice(0, 20)
  .map((h) => `  - \`${h.file}:${h.line}\` [${h.pattern}]: \`${h.snippet}\``)
  .join("\n")}

## 6. Recommended Actions per Defect Class
- **Altman Z-Score on Banks/NBFCs (High)**: Hide / return \`N/A\` for financial-sector companies in WS2.
- **Generic Fallback Pros/Cons (Low)**: Replace generic fallback with metric-cited rule or omit in WS2.
- **Missing XBRL / Price History on Small-Caps (Medium)**: Apply Coverage Policy (\`Limited data\` badge or hide from screener until backfilled).
- **Critical Mismatches (Critical)**: Fix producing pipeline / Bhavcopy vs \`companies.current_price\` sync in WS2 before UI merge.
`;
  fs.writeFileSync(path.join(AUDIT_DIR, "summary.md"), summaryMd, "utf8");

  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>WS1 Data Integrity Dashboard</title>
<style>body{font-family:system-ui,sans-serif;max-width:1100px;margin:24px auto;padding:0 16px;background:#f8fafc;color:#0f172a}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin:16px 0}
.card{background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:14px}
.num{font-size:24px;font-weight:700;font-variant-numeric:tabular-nums}
table{width:100%;border-collapse:collapse;background:#fff;margin-top:16px;font-size:13px}
th,td{border:1px solid #e2e8f0;padding:8px;text-align:left}th{background:#f1f5f9}</style></head>
<body><h1>WS1 Data Integrity Dashboard</h1>
<p>Generated ${new Date().toISOString()} · Audited ${targetCompanies.length} of ${allCompanies.length} DB companies</p>
<div class="grid">
<div class="card"><div>Data Integrity Score</div><div class="num">${scoreText}</div></div>
${dimensionResults.map(({ name, rate, checked, weight }) => `<div class="card"><div>${name} (${Math.round(weight * 100)}%)</div><div class="num">${dimensionText(rate, checked)}</div></div>`).join("\n")}
  <div class="card"><div>Critical / High / Med / Low</div><div class="num">${criticalCount} / ${highCount} / ${mediumCount} / ${lowCount}</div></div>
</div>
<h2>Worst 50 Audited Companies</h2>
<table><thead><tr><th>Symbol</th><th>Critical Defects</th><th>Non-OK Checks</th><th>OK Checks</th></tr></thead><tbody>
${worst50.map(([sym, s]) => `<tr><td>${sym}</td><td>${s.crit}</td><td>${s.fail}</td><td>${s.ok}</td></tr>`).join("")}
</tbody></table></body></html>`;
  fs.writeFileSync(path.join(AUDIT_DIR, "dashboard.html"), html, "utf8");

  client.release();
  await pool.end();
  console.log(
    `[WS1] Audit complete! Score=${scoreText}, Crit=${criticalCount}, High=${highCount}, Med=${mediumCount}, Low=${lowCount}`,
  );
  console.log(`[WS1] Outputs written to ${AUDIT_DIR}`);
}

main().catch((err) => {
  console.error("[WS1] Fatal error:", err);
  process.exit(1);
});
