import { pool, refreshMaterializedView } from '../db/pool.js';
import { cache } from '../cache/redis.js';
import { ExactDecimal } from '../domain/decimal.js';

export interface MarketTick {
  symbol: string;
  priceDeltaPercent: number;
  volume: number;
  deliveryPercent: number;
  tradeDate?: string | undefined;
}

export interface FundamentalStatementInput {
  symbol: string;
  statementType: 'annual' | 'quarterly';
  reportingType: 'consolidated' | 'standalone';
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
  actionType: 'SPLIT' | 'BONUS' | 'RIGHTS' | 'DIVIDEND';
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
  readonly name = 'LOCAL_DETERMINISTIC_FIXTURE';

  isConfigured(): boolean {
    return true;
  }

  async fetchDailyTicks(symbols: string[]): Promise<MarketTick[]> {
    const today = new Date().toISOString().split('T')[0];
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
  readonly name = 'LICENSED_CSV_JSON_FEED';

  constructor(private readonly rawRecords: unknown[]) {}

  isConfigured(): boolean {
    return Array.isArray(this.rawRecords);
  }

  static validateTick(item: unknown): MarketTick {
    if (!item || typeof item !== 'object') {
      throw new Error('Invalid tick record: expected object');
    }
    const rec = item as Record<string, unknown>;
    const symbol = typeof rec.symbol === 'string' ? rec.symbol.trim().toUpperCase() : '';
    if (!/^[A-Z0-9._-]{1,20}$/.test(symbol)) {
      throw new Error(`Invalid ticker symbol: '${String(rec.symbol)}'`);
    }
    const delta = Number(rec.priceDeltaPercent);
    const volume = Number(rec.volume);
    const delivery = Number(rec.deliveryPercent);
    if (!Number.isFinite(delta) || delta < -50 || delta > 50) {
      throw new Error(`Invalid priceDeltaPercent for ${symbol}`);
    }
    if (!Number.isFinite(volume) || volume < 0) {
      throw new Error(`Invalid volume for ${symbol}`);
    }
    if (!Number.isFinite(delivery) || delivery < 0 || delivery > 100) {
      throw new Error(`Invalid deliveryPercent for ${symbol}`);
    }
    return {
      symbol,
      priceDeltaPercent: delta,
      volume: Math.round(volume),
      deliveryPercent: delivery,
      tradeDate: typeof rec.tradeDate === 'string' ? rec.tradeDate : undefined,
    };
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
 * Fails gracefully to LocalDeterministicAdapter when credentials are unconfigured.
 */
export class HttpProviderAdapter implements MarketDataAdapter {
  readonly name = 'EXTERNAL_HTTP_MARKET_FEED';
  private readonly apiUrl = process.env.MARKET_DATA_API_URL || '';
  private readonly apiKey = process.env.MARKET_DATA_API_KEY || '';

  isConfigured(): boolean {
    return Boolean(this.apiUrl && this.apiKey);
  }

  async fetchDailyTicks(symbols: string[]): Promise<MarketTick[]> {
    if (!this.isConfigured()) {
      console.warn('[MarketDataAdapter]: External API key/URL not configured; falling back to local fixture adapter.');
      return new LocalDeterministicAdapter().fetchDailyTicks(symbols);
    }
    const res = await fetch(this.apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({ symbols }),
    });
    if (!res.ok) {
      throw new Error(`Upstream market feed returned HTTP ${res.status}`);
    }
    const payload = (await res.json()) as unknown[];
    return new CsvJsonFeedAdapter(payload).fetchDailyTicks(symbols);
  }
}

export function getActiveMarketDataAdapter(): MarketDataAdapter {
  const provider = (process.env.MARKET_DATA_PROVIDER || 'local').toLowerCase();
  if (provider === 'http') {
    const httpAdapter = new HttpProviderAdapter();
    if (httpAdapter.isConfigured()) {
      return httpAdapter;
    }
    console.warn('[MarketDataAdapter]: MARKET_DATA_PROVIDER=http requested without credentials; using local fallback.');
  }
  return new LocalDeterministicAdapter();
}

/**
 * Idempotently upserts a financial statement with full provenance metadata,
 * invalidates Redis cache for the symbol, and optionally refreshes MV.
 */
export async function upsertFundamentalsWithProvenance(
  input: FundamentalStatementInput,
  options: { refreshMv?: boolean } = {}
): Promise<{ companyId: number; periodEnd: string; isRestated: boolean }> {
  const symbol = input.symbol.trim().toUpperCase();
  const compRes = await pool.query<{ id: number }>(`SELECT id FROM companies WHERE symbol = $1`, [symbol]);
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
    ]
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
export async function upsertCorporateAction(action: CorporateActionInput): Promise<void> {
  const symbol = action.symbol.trim().toUpperCase();
  const compRes = await pool.query<{ id: number }>(`SELECT id FROM companies WHERE symbol = $1`, [symbol]);
  const company = compRes.rows[0];
  if (!company) {
    throw new Error(`Cannot ingest corporate action: unknown symbol '${symbol}'`);
  }

  const existing = await pool.query(
    `SELECT id FROM corporate_actions WHERE company_id = $1 AND action_type = $2 AND ex_date = $3`,
    [company.id, action.actionType, action.exDate]
  );
  if (existing.rows.length > 0) {
    await pool.query(
      `UPDATE corporate_actions SET adjustment_factor = $1, description = $2 WHERE id = $3`,
      [ExactDecimal.from(action.adjustmentFactor).toFixed(6), action.description, existing.rows[0].id]
    );
  } else {
    await pool.query(
      `INSERT INTO corporate_actions (company_id, action_type, ex_date, adjustment_factor, description)
       VALUES ($1, $2, $3, $4, $5)`,
      [company.id, action.actionType, action.exDate, ExactDecimal.from(action.adjustmentFactor).toFixed(6), action.description]
    );
  }
  await cache.invalidateCompany(symbol);
}
