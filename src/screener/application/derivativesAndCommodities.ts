import { pool } from "../db/pool.js";

function normCdf(x: number): number {
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + p * ax);
  const y =
    1 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-ax * ax);
  return 0.5 * (1 + sign * y);
}

function normPdf(x: number): number {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

/**
 * Deterministic Black-Scholes Greeks for European index options.
 */
export function computeBlackScholesGreeks(params: {
  spot: number;
  strike: number;
  timeYears: number;
  rate: number;
  ivDecimal: number;
  optionType: "CE" | "PE";
}): { delta: number; gamma: number; thetaPerDay: number; vegaPer1Pct: number } {
  const { spot, strike, timeYears, rate, ivDecimal, optionType } = params;
  if (spot <= 0 || strike <= 0 || timeYears <= 0 || ivDecimal <= 0) {
    return { delta: 0, gamma: 0, thetaPerDay: 0, vegaPer1Pct: 0 };
  }
  const sqrtT = Math.sqrt(timeYears);
  const d1 =
    (Math.log(spot / strike) +
      (rate + 0.5 * ivDecimal * ivDecimal) * timeYears) /
    (ivDecimal * sqrtT);
  const d2 = d1 - ivDecimal * sqrtT;
  const pdf = normPdf(d1);
  const delta = optionType === "CE" ? normCdf(d1) : normCdf(d1) - 1;
  const gamma = pdf / (spot * ivDecimal * sqrtT);
  const thetaAnnual =
    optionType === "CE"
      ? -(spot * pdf * ivDecimal) / (2 * sqrtT) -
        rate * strike * Math.exp(-rate * timeYears) * normCdf(d2)
      : -(spot * pdf * ivDecimal) / (2 * sqrtT) +
        rate * strike * Math.exp(-rate * timeYears) * normCdf(-d2);
  const vegaPer1Pct = (spot * pdf * sqrtT) / 100;
  return {
    delta: Math.round(delta * 10000) / 10000,
    gamma: Math.round(gamma * 1000000) / 1000000,
    thetaPerDay: Math.round((thetaAnnual / 365) * 10000) / 10000,
    vegaPer1Pct: Math.round(vegaPer1Pct * 10000) / 10000,
  };
}

export async function getDerivativesAndCommodities(
  options: { indexSymbol?: string; expiryDate?: string | null } = {},
) {
  const indexSymbol = (options.indexSymbol || "NIFTY").trim().toUpperCase();
  const expiryDate =
    options.expiryDate && /^\d{4}-\d{2}-\d{2}$/.test(options.expiryDate)
      ? options.expiryDate
      : null;

  const [chainRes, banRes, mtfRes, slbRes, commRes] = await Promise.all([
    expiryDate
      ? pool
          .query(
            `SELECT index_symbol, expiry_date::text, strike_price::text, option_type, ltp::text,
                  open_interest::text, oi_change::text, volume::text, implied_vol_pct::text,
                  delta::text, gamma::text, theta::text, vega::text, snapshot_time::text, source
           FROM index_option_chains
           WHERE index_symbol = $1 AND expiry_date = $2::date
           ORDER BY strike_price ASC, option_type ASC`,
            [indexSymbol, expiryDate],
          )
          .catch(() => ({ rows: [] }))
      : pool
          .query(
            `SELECT index_symbol, expiry_date::text, strike_price::text, option_type, ltp::text,
                  open_interest::text, oi_change::text, volume::text, implied_vol_pct::text,
                  delta::text, gamma::text, theta::text, vega::text, snapshot_time::text, source
           FROM index_option_chains
           WHERE index_symbol = $1
             AND expiry_date = (
               SELECT MIN(expiry_date)
               FROM index_option_chains
               WHERE index_symbol = $1
                 AND expiry_date >= (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date
             )
           ORDER BY strike_price ASC, option_type ASC`,
            [indexSymbol],
          )
          .catch(() => ({ rows: [] })),

    pool
      .query(
        `SELECT exchange_date::text, symbol, mwpl_pct::text, status, source
       FROM fno_ban_list
       WHERE exchange_date = (SELECT MAX(exchange_date) FROM fno_ban_list)
       ORDER BY mwpl_pct DESC NULLS LAST, symbol ASC`,
      )
      .catch(() => ({ rows: [] })),

    pool
      .query(
        `SELECT effective_date::text, symbol, exchange, eligible, haircut_pct::text, source
       FROM mtf_eligibility
       WHERE effective_date = (SELECT MAX(effective_date) FROM mtf_eligibility)
       ORDER BY symbol ASC`,
      )
      .catch(() => ({ rows: [] })),

    pool
      .query(
        `SELECT obs_date::text, venue, instrument, tenor, lending_fee_pct::text, volume_shares::text, units, source
       FROM slb_data
       WHERE obs_date = (SELECT MAX(obs_date) FROM slb_data)
       ORDER BY volume_shares DESC NULLS LAST`,
      )
      .catch(() => ({ rows: [] })),

    pool
      .query(
        `SELECT exchange, contract_symbol, expiry_date::text, ltp::text, unit, open_interest::text, obs_time::text, source
       FROM commodity_snapshots
       ORDER BY exchange ASC, contract_symbol ASC, expiry_date ASC`,
      )
      .catch(() => ({ rows: [] })),
  ]);

  let callOi = 0;
  let putOi = 0;
  for (const r of chainRes.rows) {
    const oi = Number(r.open_interest || 0);
    if (r.option_type === "CE") callOi += oi;
    else if (r.option_type === "PE") putOi += oi;
  }
  const pcrOi = callOi > 0 ? Math.round((putOi / callOi) * 1000) / 1000 : null;

  return {
    optionChain: {
      indexSymbol,
      expiryDate: chainRes.rows[0]?.expiry_date ?? expiryDate,
      snapshotTime: chainRes.rows[0]?.snapshot_time ?? null,
      source: chainRes.rows[0]?.source ?? null,
      pcrOi,
      totalCallOi: callOi,
      totalPutOi: putOi,
      contracts: chainRes.rows,
    },
    fnoBanList: banRes.rows,
    mtfEligibility: mtfRes.rows,
    slbData: slbRes.rows,
    commodities: commRes.rows,
  };
}
