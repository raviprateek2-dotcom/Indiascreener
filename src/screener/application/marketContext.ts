import { queryResearch } from "../db/pool.js";

export interface MarketContextOptions {
  indexSymbol?: string;
  asOfDate?: string | null;
}

export async function getMarketContext(options: MarketContextOptions = {}) {
  const indexSymbol = (options.indexSymbol || "NIFTY 50").trim().toUpperCase();
  const rawAsOf = options.asOfDate ? String(options.asOfDate).trim() : null;
  const asOfDate =
    rawAsOf && /^\d{4}-\d{2}-\d{2}$/.test(rawAsOf) ? rawAsOf : null;

  const [
    flowsRes,
    flowAggRes,
    sectorFpiRes,
    indexValRes,
    vixRes,
    constituentsRes,
  ] = await Promise.all([
    queryResearch<{
      flow_date: string;
      category: string;
      gross_buy_cr: string | null;
      gross_sell_cr: string | null;
      net_flow_cr: string;
      cumulative_30d_cr: string | null;
      source: string;
      as_of: string;
    }>(
      `SELECT flow_date::text, category, gross_buy_cr::text, gross_sell_cr::text,
              net_flow_cr::text, cumulative_30d_cr::text, source, as_of::text
       FROM institutional_flows_daily
       ORDER BY flow_date DESC, category ASC
       LIMIT 30`,
    ).catch(() => ({ rows: [] })),

    queryResearch<{
      category: string;
      days: number;
      signed_sum_cr: string;
      latest_date: string;
      source: string;
    }>(
      `SELECT category, COUNT(*)::int AS days, ROUND(SUM(net_flow_cr)::numeric, 2)::text AS signed_sum_cr,
              MAX(flow_date)::text AS latest_date, MAX(source) AS source
       FROM (
         SELECT category, net_flow_cr, flow_date, source,
                ROW_NUMBER() OVER (PARTITION BY category ORDER BY flow_date DESC) AS rn
         FROM institutional_flows_daily
       ) t
       WHERE rn <= 30
       GROUP BY category
       ORDER BY category ASC`,
    ).catch(() => ({ rows: [] })),

    queryResearch<{
      period_end: string;
      period_type: string;
      sector_name: string;
      net_flow_cr: string;
      auc_cr: string | null;
      unit: string;
      definition_note: string | null;
      source: string;
    }>(
      `SELECT period_end::text, period_type, sector_name, net_flow_cr::text, auc_cr::text, unit, definition_note, source
       FROM sector_fpi_flows
       WHERE period_end = (SELECT MAX(period_end) FROM sector_fpi_flows)
       ORDER BY ABS(net_flow_cr) DESC
       LIMIT 20`,
    ).catch(() => ({ rows: [] })),

    queryResearch<{
      index_symbol: string;
      obs_date: string;
      close_value: string | null;
      pe_ratio: string | null;
      pb_ratio: string | null;
      dividend_yield: string | null;
      source: string;
    }>(
      `SELECT index_symbol, obs_date::text, close_value::text, pe_ratio::text, pb_ratio::text, dividend_yield::text, source
       FROM index_valuation_history
       WHERE index_symbol = $1
       ORDER BY obs_date DESC
       LIMIT 15`,
      [indexSymbol],
    ).catch(() => ({ rows: [] })),

    queryResearch<{
      obs_date: string;
      close_value: string;
      prev_close: string | null;
      change_pct: string | null;
      cadence: string;
      source: string;
    }>(
      `SELECT obs_date::text, close_value::text, prev_close::text, change_pct::text, cadence, source
       FROM india_vix_history
       ORDER BY obs_date DESC
       LIMIT 15`,
    ).catch(() => ({ rows: [] })),

    asOfDate
      ? queryResearch<{
          symbol: string;
          name: string | null;
          exchange: string;
          market_cap: string | null;
          weight_pct: string | null;
          return_1d_pct: string | null;
          price_as_of: string | null;
          effective_from: string;
          effective_to: string | null;
          source_event: string | null;
          archive_complete: boolean;
          source: string;
        }>(
          `SELECT m.symbol, c.name,
                  CASE WHEN c.nse_symbol IS NOT NULL AND c.bse_code IS NOT NULL THEN 'BOTH'
                       WHEN c.bse_code IS NOT NULL THEN 'BSE' ELSE 'NSE' END AS exchange,
                  mv.market_cap::text, m.weight_pct::text, ct.return_1d_pct::text,
                  COALESCE(ct.as_of_date::text, c.as_of::text) AS price_as_of,
                  m.effective_from::text, m.effective_to::text, m.source_event, m.archive_complete, m.source
           FROM index_constituent_membership m
           LEFT JOIN companies c ON c.id = m.company_id OR UPPER(c.symbol) = UPPER(m.symbol)
           LEFT JOIN mv_company_ttm_ratios mv ON mv.company_id = c.id
           LEFT JOIN company_technicals ct ON ct.company_id = c.id
           WHERE m.index_symbol = $1
             AND m.effective_from <= $2::date
             AND (m.effective_to IS NULL OR m.effective_to > $2::date)
           ORDER BY m.weight_pct DESC NULLS LAST, m.symbol ASC`,
          [indexSymbol, asOfDate],
        ).catch(() => ({ rows: [] }))
      : queryResearch<{
          symbol: string;
          name: string | null;
          exchange: string;
          market_cap: string | null;
          weight_pct: string | null;
          return_1d_pct: string | null;
          price_as_of: string | null;
          effective_from: string;
          effective_to: string | null;
          source_event: string | null;
          archive_complete: boolean;
          source: string;
        }>(
          `SELECT m.symbol, c.name,
                  CASE WHEN c.nse_symbol IS NOT NULL AND c.bse_code IS NOT NULL THEN 'BOTH'
                       WHEN c.bse_code IS NOT NULL THEN 'BSE' ELSE 'NSE' END AS exchange,
                  mv.market_cap::text, m.weight_pct::text, ct.return_1d_pct::text,
                  COALESCE(ct.as_of_date::text, c.as_of::text) AS price_as_of,
                  m.effective_from::text, m.effective_to::text, m.source_event, m.archive_complete, m.source
           FROM index_constituent_membership m
           LEFT JOIN companies c ON c.id = m.company_id OR UPPER(c.symbol) = UPPER(m.symbol)
           LEFT JOIN mv_company_ttm_ratios mv ON mv.company_id = c.id
           LEFT JOIN company_technicals ct ON ct.company_id = c.id
           WHERE m.index_symbol = $1 AND m.effective_to IS NULL
           ORDER BY m.weight_pct DESC NULLS LAST, m.symbol ASC`,
          [indexSymbol],
        ).catch(() => ({ rows: [] })),
  ]);

  const expectedMinConstituents = /NIFTY\s*500/i.test(indexSymbol)
    ? 500
    : /NIFTY\s*50/i.test(indexSymbol)
      ? 50
      : 1;
  const archiveComplete =
    constituentsRes.rows.length >= expectedMinConstituents
      ? constituentsRes.rows.every(
          (r: { archive_complete: boolean }) => r.archive_complete,
        )
      : false;

  return {
    institutionalFlows: {
      daily: flowsRes.rows,
      aggregates30d: flowAggRes.rows,
    },
    sectorFpiFlows: sectorFpiRes.rows,
    indexValuations: {
      indexSymbol,
      history: indexValRes.rows,
      latest: indexValRes.rows[0] ?? null,
    },
    indiaVix: {
      latest: vixRes.rows[0] ?? null,
      history: vixRes.rows,
    },
    indexConstituents: {
      indexSymbol,
      asOfDate,
      isHistorical: Boolean(asOfDate),
      archiveComplete,
      constituents: constituentsRes.rows,
    },
  };
}
