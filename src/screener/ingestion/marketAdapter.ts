import { boundedFetch } from "./boundedFetch.js";
import zlib from "zlib";
import { pool, refreshMaterializedView } from "../db/pool.js";
import { cache } from "../cache/redis.js";
import { ExactDecimal } from "../domain/decimal.js";

export interface MarketTick {
  symbol: string;
  priceDeltaPercent: number;
  volume: number;
  deliveryPercent: number;
  tradeDate?: string | undefined;
  exactClose?: number | undefined;
  exactOpen?: number | undefined;
  exactHigh?: number | undefined;
  exactLow?: number | undefined;
}

// Reject missing and malformed numeric data instead of coercing blanks/null to zero.
function finiteNumber(value: unknown): number {
  if (
    typeof value !== "number" &&
    (typeof value !== "string" ||
      !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value.trim()))
  )
    return NaN;
  return Number(value);
}

export function hasExactCandle(tick: MarketTick): boolean {
  const {
    exactOpen: o,
    exactHigh: h,
    exactLow: l,
    exactClose: c,
    volume,
  } = tick;
  return (
    o !== undefined &&
    h !== undefined &&
    l !== undefined &&
    c !== undefined &&
    [o, h, l, c].every((n) => Number.isFinite(n) && n > 0) &&
    h >= Math.max(o, c) &&
    l <= Math.min(o, c) &&
    Number.isSafeInteger(volume) &&
    volume >= 0
  );
}

export interface FundamentalStatementInput {
  symbol: string;
  statementType: "annual" | "quarterly";
  reportingType: "consolidated" | "standalone";
  fiscalYear: number;
  periodEnd: string; // YYYY-MM-DD
  periodName: string;
  sales: string;
  expenses: string;
  operatingProfit: string;
  opmPercent: string;
  profitBeforeTax: string;
  netProfit: string;
  eps: string;
  source: string;
  isRestated?: boolean;
}

export interface CorporateActionInput {
  symbol: string;
  actionType: "SPLIT" | "BONUS" | "RIGHTS" | "DIVIDEND";
  exDate: string;
  adjustmentFactor: string;
  description: string;
}

export interface MarketDataAdapter {
  readonly name: string;
  isConfigured(): boolean;
  fetchDailyTicks(symbols: string[]): Promise<MarketTick[]>;
}

/**
 * Deterministic local fallback adapter used when external licensed market data API keys are absent.
 */
export class LocalDeterministicAdapter implements MarketDataAdapter {
  readonly name = "LOCAL_DETERMINISTIC_FIXTURE";

  isConfigured(): boolean {
    return true;
  }

  async fetchDailyTicks(symbols: string[]): Promise<MarketTick[]> {
    const today = new Date().toISOString().split("T")[0];
    return symbols.map((symbol, idx) => {
      const seed = (symbol.charCodeAt(0) + idx) % 11;
      const delta = Number(((seed - 5) * 0.25).toFixed(2));
      return {
        symbol,
        priceDeltaPercent: delta,
        volume: 1200000 + seed * 185000,
        deliveryPercent: 45 + (seed % 20),
        tradeDate: today,
      };
    });
  }
}

/**
 * Structured CSV/JSON feed adapter with strict runtime schema validation.
 */
export class CsvJsonFeedAdapter implements MarketDataAdapter {
  readonly name = "LICENSED_CSV_JSON_FEED";

  constructor(private readonly rawRecords: unknown[]) {}

  isConfigured(): boolean {
    return Array.isArray(this.rawRecords);
  }

  static validateTick(item: unknown): MarketTick {
    if (!item || typeof item !== "object") {
      throw new Error("Invalid tick record: expected object");
    }
    const rec = item as Record<string, unknown>;
    const symbol =
      typeof rec.symbol === "string" ? rec.symbol.trim().toUpperCase() : "";
    if (!/^[A-Z0-9._-]{1,20}$/.test(symbol)) {
      throw new Error(`Invalid ticker symbol: '${String(rec.symbol)}'`);
    }
    const delta = finiteNumber(rec.priceDeltaPercent);
    const volume = finiteNumber(rec.volume);
    const delivery = finiteNumber(rec.deliveryPercent);
    if (!Number.isFinite(delta) || delta < -50 || delta > 50) {
      throw new Error(`Invalid priceDeltaPercent for ${symbol}`);
    }
    if (!Number.isSafeInteger(volume) || volume < 0) {
      throw new Error(`Invalid volume for ${symbol}`);
    }
    if (!Number.isFinite(delivery) || delivery < 0 || delivery > 100) {
      throw new Error(`Invalid deliveryPercent for ${symbol}`);
    }
    const tick: MarketTick = {
      symbol,
      priceDeltaPercent: delta,
      volume,
      deliveryPercent: delivery,
      tradeDate:
        typeof rec.tradeDate === "string" ? rec.tradeDate.trim() : undefined,
      exactOpen: finiteNumber(rec.exactOpen),
      exactHigh: finiteNumber(rec.exactHigh),
      exactLow: finiteNumber(rec.exactLow),
      exactClose: finiteNumber(rec.exactClose),
    };
    if (
      !tick.tradeDate ||
      !/^\d{4}-\d{2}-\d{2}$/.test(tick.tradeDate) ||
      !hasExactCandle(tick)
    ) {
      throw new Error(`Missing or invalid exact daily candle for ${symbol}`);
    }
    return tick;
  }

  async fetchDailyTicks(symbols: string[]): Promise<MarketTick[]> {
    const filter = new Set(symbols.map((s) => s.toUpperCase()));
    const valid: MarketTick[] = [];
    for (const item of this.rawRecords) {
      const tick = CsvJsonFeedAdapter.validateTick(item);
      if (filter.size === 0 || filter.has(tick.symbol)) {
        valid.push(tick);
      }
    }
    return valid;
  }
}

/**
 * External HTTP market feed adapter (requires MARKET_DATA_API_URL + MARKET_DATA_API_KEY).
 * Rejects missing credentials rather than manufacturing market data.
 */
export class HttpProviderAdapter implements MarketDataAdapter {
  readonly name = "EXTERNAL_HTTP_MARKET_FEED";
  private readonly apiUrl = process.env.MARKET_DATA_API_URL || "";
  private readonly apiKey = process.env.MARKET_DATA_API_KEY || "";

  isConfigured(): boolean {
    return Boolean(this.apiUrl && this.apiKey);
  }

  async fetchDailyTicks(symbols: string[]): Promise<MarketTick[]> {
    if (!this.isConfigured()) {
      throw new Error("HTTP market provider credentials are not configured");
    }
    const res = await boundedFetch(this.apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({ symbols }),
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) {
      throw new Error(`Upstream market feed returned HTTP ${res.status}`);
    }
    const payload = (await res.json()) as unknown[];
    return new CsvJsonFeedAdapter(payload).fetchDailyTicks(symbols);
  }
}

export function extractCsvFromZipBuffer(zipBuf: Buffer): string {
  const maxArchive = 32 * 1024 * 1024;
  const maxCsv = 64 * 1024 * 1024;
  if (zipBuf.length > maxArchive || zipBuf.length < 22)
    throw new Error("Invalid or oversized archive");
  // Locate End of Central Directory (0x06054b50) to support data-descriptor ZIPs cleanly
  let eocdOffset = -1;
  for (
    let i = zipBuf.length - 22;
    i >= Math.max(0, zipBuf.length - 65557);
    i--
  ) {
    if (zipBuf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) throw new Error("Invalid ZIP archive: EOCD not found");

  const cdOffset = zipBuf.readUInt32LE(eocdOffset + 16);
  if (
    cdOffset + 46 > eocdOffset ||
    zipBuf.readUInt32LE(cdOffset) !== 0x02014b50
  ) {
    throw new Error("Invalid ZIP central directory header");
  }
  const method = zipBuf.readUInt16LE(cdOffset + 10);
  const compSize = zipBuf.readUInt32LE(cdOffset + 20);
  const uncompSize = zipBuf.readUInt32LE(cdOffset + 24);
  const localOffset = zipBuf.readUInt32LE(cdOffset + 42);
  if (
    ![0, 8].includes(method) ||
    compSize > maxArchive ||
    uncompSize > maxCsv ||
    localOffset + 30 > cdOffset ||
    zipBuf.readUInt32LE(localOffset) !== 0x04034b50
  ) {
    throw new Error("Unsupported or oversized ZIP entry");
  }
  const nameLen = zipBuf.readUInt16LE(localOffset + 26);
  const extraLen = zipBuf.readUInt16LE(localOffset + 28);
  const dataStart = localOffset + 30 + nameLen + extraLen;
  if (dataStart + compSize > cdOffset)
    throw new Error("ZIP entry exceeds archive data bounds");
  const compressed = zipBuf.subarray(dataStart, dataStart + compSize);
  const raw =
    method === 0
      ? compressed
      : zlib.inflateRawSync(compressed, { maxOutputLength: maxCsv });
  if (raw.length !== uncompSize || raw.length > maxCsv)
    throw new Error("ZIP entry size mismatch");
  return raw.toString("utf-8");
}

export function parseUdiffBhavcopyCsv(
  csvText: string,
  wanted: Set<string>,
  allowedSeries: Set<string> | null,
): MarketTick[] {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) throw new Error("Empty UDiFF Bhavcopy archive");
  const headers = lines[0]!
    .replace(/^\uFEFF/, "")
    .split(",")
    .map((h) => h.trim());
  const idx = (name: string) => headers.indexOf(name);
  const iSym = idx("TckrSymb");
  const iSrs = idx("SctySrs");
  const iOpen = idx("OpnPric");
  const iHigh = idx("HghPric");
  const iLow = idx("LwPric");
  const iClose = idx("ClsPric");
  const iPrev = idx("PrvsClsgPric");
  const iVol = idx("TtlTradgVol");
  const iDate = idx("TradDt");

  const required = [
    "TckrSymb",
    "OpnPric",
    "HghPric",
    "LwPric",
    "ClsPric",
    "TtlTradgVol",
    "TradDt",
    ...(allowedSeries ? ["SctySrs"] : []),
  ];
  const missing = required.filter(
    (name) => headers.filter((h) => h === name).length !== 1,
  );
  if (missing.length > 0)
    throw new Error(
      `Invalid UDiFF Bhavcopy schema: missing or duplicate required columns: ${missing.join(", ")}`,
    );

  const ticks: MarketTick[] = [];
  for (let r = 1; r < lines.length; r++) {
    const cols = lines[r]!.split(",");
    const series = (cols[iSrs] || "").trim().toUpperCase();
    if (allowedSeries && !allowedSeries.has(series)) continue;
    const symbol = (cols[iSym] || "").trim().toUpperCase();
    if (!symbol || (wanted.size > 0 && !wanted.has(symbol))) continue;
    const close = finiteNumber(cols[iClose]);
    const prev = finiteNumber(cols[iPrev]);
    const delta = prev > 0 ? ((close - prev) / prev) * 100 : 0;
    const tick: MarketTick = {
      symbol,
      priceDeltaPercent: Math.round(delta * 100) / 100,
      volume: finiteNumber(cols[iVol]),
      deliveryPercent: 0,
      tradeDate: (cols[iDate] || "").trim(),
      exactClose: close,
      exactOpen: finiteNumber(cols[iOpen]),
      exactHigh: finiteNumber(cols[iHigh]),
      exactLow: finiteNumber(cols[iLow]),
    };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tick.tradeDate!) || !hasExactCandle(tick)) {
      // An invalid row is excluded, never repaired into fictional market data.
      continue;
    }
    ticks.push(tick);
  }
  return ticks;
}

/**
 * Live NSE + BSE UDiFF Bhavcopy adapter fetching official EOD archives.
 */
export class NseBhavcopyAdapter implements MarketDataAdapter {
  readonly name = "NSE_BHAVCOPY";

  isConfigured(): boolean {
    return true;
  }

  async fetchDailyTicks(symbols: string[]): Promise<MarketTick[]> {
    const wanted = new Set(symbols.map((s) => s.toUpperCase()));
    const nowIst = new Date(Date.now() + 5.5 * 3600 * 1000);
    let nseCsv: string | null = null;

    for (let lookback = 0; lookback <= 4; lookback++) {
      const d = new Date(nowIst.getTime() - lookback * 86400 * 1000);
      const ymd = d.toISOString().slice(0, 10).replace(/-/g, "");
      const url = `https://nsearchives.nseindia.com/content/cm/BhavCopy_NSE_CM_0_0_0_${ymd}_F_0000.csv.zip`;
      const res = await boundedFetch(url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
          Accept: "*/*",
          Referer: "https://www.nseindia.com/all-reports",
        },
        signal: AbortSignal.timeout(12_000),
      });
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        nseCsv = extractCsvFromZipBuffer(buf);
        break;
      }
    }

    if (!nseCsv) {
      throw new Error("Unable to fetch recent NSE UDiFF Bhavcopy archive");
    }

    const nseTicks = parseUdiffBhavcopyCsv(
      nseCsv,
      wanted,
      new Set(["EQ", "BE", "BZ", "SM", "ST", "BL"]),
    );
    const matched = new Set(nseTicks.map((t) => t.symbol));
    const missing = new Set([...wanted].filter((s) => !matched.has(s)));

    if (missing.size > 0) {
      try {
        for (let lookback = 0; lookback <= 4; lookback++) {
          const d = new Date(nowIst.getTime() - lookback * 86400 * 1000);
          const ymd = d.toISOString().slice(0, 10).replace(/-/g, "");
          const bseUrl = `https://www.bseindia.com/download/BhavCopy/Equity/BhavCopy_BSE_CM_0_0_0_${ymd}_F_0000.CSV`;
          const bseRes = await boundedFetch(bseUrl, {
            headers: {
              "User-Agent":
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
              Accept: "*/*",
              Referer: "https://www.bseindia.com/",
            },
            signal: AbortSignal.timeout(12_000),
          });
          if (bseRes.ok) {
            const contentType = (
              bseRes.headers.get("content-type") || ""
            ).toLowerCase();
            const bseCsv = await bseRes.text();
            if (contentType.includes("text/html") || /^\s*</.test(bseCsv)) {
              continue;
            }
            const bseTicks = parseUdiffBhavcopyCsv(bseCsv, missing, null);
            if (bseTicks.length === 0) {
              continue;
            }
            nseTicks.push(...bseTicks);
            break;
          }
        }
      } catch (err) {
        if (err instanceof Error && err.message.includes("UDiFF Bhavcopy"))
          throw err;
        // A network failure leaves missing symbols; sync reports incomplete coverage.
        console.warn(
          "[MarketDataAdapter]: BSE fallback failed; coverage incomplete.",
        );
      }
    }

    return nseTicks;
  }
}

export function getActiveMarketDataAdapter(): MarketDataAdapter {
  const provider = (process.env.MARKET_DATA_PROVIDER || "").toLowerCase();
  if (provider === "http") {
    const httpAdapter = new HttpProviderAdapter();
    if (httpAdapter.isConfigured()) {
      return httpAdapter;
    }
    console.warn(
      "[MarketDataAdapter]: MARKET_DATA_PROVIDER=http requested without credentials; using NSE Bhavcopy.",
    );
    return new NseBhavcopyAdapter();
  }
  if (
    provider === "nse" ||
    (!provider &&
      !process.env.VITEST &&
      (process.env.VERCEL === "1" || process.env.NODE_ENV === "production"))
  ) {
    return new NseBhavcopyAdapter();
  }
  return new LocalDeterministicAdapter();
}

/**
 * Idempotently upserts a financial statement with full provenance metadata,
 * invalidates Redis cache for the symbol, and optionally refreshes MV.
 */
export async function upsertFundamentalsWithProvenance(
  input: FundamentalStatementInput,
  options: { refreshMv?: boolean } = {},
): Promise<{ companyId: number; periodEnd: string; isRestated: boolean }> {
  const symbol = input.symbol.trim().toUpperCase();
  const compRes = await pool.query<{ id: number }>(
    `SELECT id FROM companies WHERE symbol = $1`,
    [symbol],
  );
  const company = compRes.rows[0];
  if (!company) {
    throw new Error(`Cannot ingest fundamentals: unknown symbol '${symbol}'`);
  }

  // Validate exact decimal strings before DB write
  const sales = ExactDecimal.from(input.sales).toFixed(2);
  const expenses = ExactDecimal.from(input.expenses).toFixed(2);
  const op = ExactDecimal.from(input.operatingProfit).toFixed(2);
  const opm = ExactDecimal.from(input.opmPercent).toFixed(2);
  const pbt = ExactDecimal.from(input.profitBeforeTax).toFixed(2);
  const np = ExactDecimal.from(input.netProfit).toFixed(2);
  const eps = ExactDecimal.from(input.eps).toFixed(2);
  const isRestated = Boolean(input.isRestated);

  await pool.query(
    `INSERT INTO financial_statements (
       company_id, statement_type, reporting_type, fiscal_year, period_end, period_name,
       sales, expenses, operating_profit, opm_percent, profit_before_tax, net_profit, eps,
       source, ingested_at, is_restated
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, CURRENT_TIMESTAMP, $15)
     ON CONFLICT (company_id, statement_type, reporting_type, period_end) DO UPDATE SET
       sales = EXCLUDED.sales,
       expenses = EXCLUDED.expenses,
       operating_profit = EXCLUDED.operating_profit,
       opm_percent = EXCLUDED.opm_percent,
       profit_before_tax = EXCLUDED.profit_before_tax,
       net_profit = EXCLUDED.net_profit,
       eps = EXCLUDED.eps,
       source = EXCLUDED.source,
       ingested_at = CURRENT_TIMESTAMP,
       is_restated = EXCLUDED.is_restated,
       updated_at = CURRENT_TIMESTAMP`,
    [
      company.id,
      input.statementType,
      input.reportingType,
      input.fiscalYear,
      input.periodEnd,
      input.periodName,
      sales,
      expenses,
      op,
      opm,
      pbt,
      np,
      eps,
      input.source,
      isRestated,
    ],
  );

  await cache.invalidateCompany(symbol);
  if (options.refreshMv) {
    await refreshMaterializedView();
  }

  return { companyId: company.id, periodEnd: input.periodEnd, isRestated };
}

/**
 * Idempotently records a corporate action (SPLIT / BONUS / RIGHTS / DIVIDEND).
 */
export async function upsertCorporateAction(
  action: CorporateActionInput,
): Promise<void> {
  const symbol = action.symbol.trim().toUpperCase();
  const compRes = await pool.query<{ id: number }>(
    `SELECT id FROM companies WHERE symbol = $1`,
    [symbol],
  );
  const company = compRes.rows[0];
  if (!company) {
    throw new Error(
      `Cannot ingest corporate action: unknown symbol '${symbol}'`,
    );
  }

  const existing = await pool.query(
    `SELECT id FROM corporate_actions WHERE company_id = $1 AND action_type = $2 AND ex_date = $3`,
    [company.id, action.actionType, action.exDate],
  );
  if (existing.rows.length > 0) {
    await pool.query(
      `UPDATE corporate_actions SET adjustment_factor = $1, description = $2 WHERE id = $3`,
      [
        ExactDecimal.from(action.adjustmentFactor).toFixed(6),
        action.description,
        existing.rows[0].id,
      ],
    );
  } else {
    await pool.query(
      `INSERT INTO corporate_actions (company_id, action_type, ex_date, adjustment_factor, description)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        company.id,
        action.actionType,
        action.exDate,
        ExactDecimal.from(action.adjustmentFactor).toFixed(6),
        action.description,
      ],
    );
  }
  await cache.invalidateCompany(symbol);
}
