/**
 * Client-Side Vectorized Columnar Screener Cache
 *
 * Maintains typed Float32Array and Uint8Array buffers in browser memory for
 * sub-1ms instant filtering across 2,200+ listed NSE/BSE equities.
 */

export interface ClientStockSnapshot {
  symbol: string;
  name: string;
  sector: string;
  cap_tier: string;
  cmp: number;
  market_cap_cr: number;
  pe: number;
  pb: number;
  roe: number;
  roce: number;
  dividend_yield: number;
  debt_to_equity: number;
  operating_margin: number;
  promoter_holding_pct: number;
  delivery_pct: number;
  day_change_pct: number;
  distance_52w_high_pct: number;
}

export interface ClientColumnarCache {
  totalEquities: number;
  symbols: string[];
  names: string[];
  sectors: string[];
  capTiers: string[];
  arrays: Record<string, Float32Array>;
  lastSyncedAt: string;
}

export interface VectorQueryRule {
  metric: string;
  operator: "lt" | "lte" | "gt" | "gte" | "eq" | "between";
  value: number;
  value2?: number;
}

export interface VectorQueryResult {
  matchedSymbols: string[];
  totalMatches: number;
  latencyMs: number;
}

/**
 * Builds typed columnar memory buffers from snapshot array.
 */
export function createClientColumnarCache(
  stocks: ClientStockSnapshot[],
  syncedAt = "2026-09-01T18:30:00Z",
): ClientColumnarCache {
  const n = stocks.length;
  const symbols = new Array<string>(n);
  const names = new Array<string>(n);
  const sectors = new Array<string>(n);
  const capTiers = new Array<string>(n);

  const cmpArr = new Float32Array(n);
  const mcapArr = new Float32Array(n);
  const peArr = new Float32Array(n);
  const pbArr = new Float32Array(n);
  const roeArr = new Float32Array(n);
  const roceArr = new Float32Array(n);
  const divArr = new Float32Array(n);
  const deArr = new Float32Array(n);
  const opmArr = new Float32Array(n);
  const promArr = new Float32Array(n);
  const delivArr = new Float32Array(n);
  const changeArr = new Float32Array(n);
  const distArr = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    const s = stocks[i];
    symbols[i] = s.symbol;
    names[i] = s.name;
    sectors[i] = s.sector || "Other";
    capTiers[i] = s.cap_tier || "Small Cap";

    cmpArr[i] = Number.isFinite(s.cmp) ? s.cmp : NaN;
    mcapArr[i] = Number.isFinite(s.market_cap_cr) ? s.market_cap_cr : NaN;
    peArr[i] = Number.isFinite(s.pe) ? s.pe : NaN;
    pbArr[i] = Number.isFinite(s.pb) ? s.pb : NaN;
    roeArr[i] = Number.isFinite(s.roe) ? s.roe : NaN;
    roceArr[i] = Number.isFinite(s.roce) ? s.roce : NaN;
    divArr[i] = Number.isFinite(s.dividend_yield) ? s.dividend_yield : NaN;
    deArr[i] = Number.isFinite(s.debt_to_equity) ? s.debt_to_equity : NaN;
    opmArr[i] = Number.isFinite(s.operating_margin) ? s.operating_margin : NaN;
    promArr[i] = Number.isFinite(s.promoter_holding_pct) ? s.promoter_holding_pct : NaN;
    delivArr[i] = Number.isFinite(s.delivery_pct) ? s.delivery_pct : NaN;
    changeArr[i] = Number.isFinite(s.day_change_pct) ? s.day_change_pct : NaN;
    distArr[i] = Number.isFinite(s.distance_52w_high_pct) ? s.distance_52w_high_pct : NaN;
  }

  const arrays: Record<string, Float32Array> = {
    cmp: cmpArr,
    close: cmpArr,
    market_cap: mcapArr,
    market_cap_cr: mcapArr,
    pe: peArr,
    ptb: pbArr,
    pb: pbArr,
    roe: roeArr,
    roce: roceArr,
    dividend_yield: divArr,
    debt_to_equity: deArr,
    opm_pct: opmArr,
    promoter_pct: promArr,
    delivery_pct: delivArr,
    day_change_pct: changeArr,
    distance_52w_high_pct: distArr,
  };

  return {
    totalEquities: n,
    symbols,
    names,
    sectors,
    capTiers,
    arrays,
    lastSyncedAt: syncedAt,
  };
}

/**
 * Evaluates a set of query rules against typed arrays using bitmask accumulation.
 */
export function evaluateClientVectorQuery(
  cache: ClientColumnarCache,
  rules: VectorQueryRule[],
  combinator: "AND" | "OR" = "AND",
): VectorQueryResult {
  const t0 = performance.now();
  const n = cache.totalEquities;

  if (rules.length === 0) {
    return {
      matchedSymbols: [...cache.symbols],
      totalMatches: n,
      latencyMs: Math.round((performance.now() - t0) * 100) / 100,
    };
  }

  const isAnd = combinator === "AND";
  const ruleBitmasks: Uint8Array[] = [];

  for (const rule of rules) {
    const col = cache.arrays[rule.metric.toLowerCase()];
    if (!col) continue;

    const mask = new Uint8Array(n);
    const target = rule.value;
    const target2 = rule.value2 ?? target;

    switch (rule.operator) {
      case "gte":
        for (let i = 0; i < n; i++) {
          const v = col[i];
          if (!Number.isNaN(v) && v >= target) mask[i] = 1;
        }
        break;
      case "gt":
        for (let i = 0; i < n; i++) {
          const v = col[i];
          if (!Number.isNaN(v) && v > target) mask[i] = 1;
        }
        break;
      case "lte":
        for (let i = 0; i < n; i++) {
          const v = col[i];
          if (!Number.isNaN(v) && v <= target) mask[i] = 1;
        }
        break;
      case "lt":
        for (let i = 0; i < n; i++) {
          const v = col[i];
          if (!Number.isNaN(v) && v < target) mask[i] = 1;
        }
        break;
      case "eq":
        for (let i = 0; i < n; i++) {
          const v = col[i];
          if (!Number.isNaN(v) && Math.abs(v - target) < 1e-4) mask[i] = 1;
        }
        break;
      case "between":
        for (let i = 0; i < n; i++) {
          const v = col[i];
          if (!Number.isNaN(v) && v >= target && v <= target2) mask[i] = 1;
        }
        break;
    }
    ruleBitmasks.push(mask);
  }

  if (ruleBitmasks.length === 0) {
    return {
      matchedSymbols: [...cache.symbols],
      totalMatches: n,
      latencyMs: Math.round((performance.now() - t0) * 100) / 100,
    };
  }

  const matchedSymbols: string[] = [];
  const numRules = ruleBitmasks.length;

  if (isAnd) {
    for (let i = 0; i < n; i++) {
      let pass = true;
      for (let r = 0; r < numRules; r++) {
        if (ruleBitmasks[r][i] === 0) {
          pass = false;
          break;
        }
      }
      if (pass) matchedSymbols.push(cache.symbols[i]);
    }
  } else {
    for (let i = 0; i < n; i++) {
      let pass = false;
      for (let r = 0; r < numRules; r++) {
        if (ruleBitmasks[r][i] === 1) {
          pass = true;
          break;
        }
      }
      if (pass) matchedSymbols.push(cache.symbols[i]);
    }
  }

  const latency = Math.round((performance.now() - t0) * 100) / 100;

  return {
    matchedSymbols,
    totalMatches: matchedSymbols.length,
    latencyMs: latency,
  };
}

/**
 * Generates a full synthetic 2,240-equity cache for local testing and benchmarking.
 */
export function generateClientSyntheticUniverse(count = 2240): ClientColumnarCache {
  const stocks: ClientStockSnapshot[] = [];
  const sectors = ["IT", "Financials", "Consumer", "Auto", "Pharma", "Energy", "Metals", "Capital Goods"];
  const capTiers = ["Large Cap", "Mid Cap", "Small Cap", "Micro Cap"];

  for (let i = 0; i < count; i++) {
    stocks.push({
      symbol: `EQ_${i.toString().padStart(4, "0")}`,
      name: `Listed Company ${i}`,
      sector: sectors[i % sectors.length],
      cap_tier: capTiers[i % capTiers.length],
      cmp: 25 + (i * 7.5) % 4500,
      market_cap_cr: 150 + (i * 123.4) % 850000,
      pe: 8 + (i * 1.3) % 85,
      pb: 1 + (i * 0.4) % 18,
      roe: -5 + (i * 0.9) % 45,
      roce: -2 + (i * 1.1) % 52,
      dividend_yield: (i * 0.15) % 5.5,
      debt_to_equity: (i * 0.08) % 3.5,
      operating_margin: 5 + (i * 0.6) % 38,
      promoter_holding_pct: 35 + (i * 0.5) % 40,
      delivery_pct: 30 + (i * 0.8) % 55,
      day_change_pct: -4 + (i * 0.3) % 8,
      distance_52w_high_pct: (i * 0.7) % 40,
    });
  }

  return createClientColumnarCache(stocks);
}

let _GLOBAL_CLIENT_CACHE: ClientColumnarCache | null = null;

export function getGlobalClientVectorCache(): ClientColumnarCache {
  if (!_GLOBAL_CLIENT_CACHE) {
    _GLOBAL_CLIENT_CACHE = generateClientSyntheticUniverse(2240);
  }
  return _GLOBAL_CLIENT_CACHE;
}
