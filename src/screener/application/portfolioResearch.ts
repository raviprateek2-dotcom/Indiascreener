import { pool } from "../db/pool.js";

export interface PortfolioHoldingResult {
  symbol: string;
  name: string;
  sector: string;
  qty: number;
  avgPrice: number | null;
  currentPrice: number | null;
  priceAsOf: string | null;
  exchange: "NSE" | "BSE" | "BOTH";
  marketValueInr: number | null;
  weightPct: number | null;
  unrealizedPnlPct: number | null;
}

export interface PortfolioResearchResult {
  question: string;
  holdingCount: number;
  valuedHoldingCount: number;
  totalMarketValueInr: number;
  top1ConcentrationPct: number | null;
  top3ConcentrationPct: number | null;
  sectorWeights: Array<{
    sector: string;
    weightPct: number;
    marketValueInr: number;
  }>;
  holdings: PortfolioHoldingResult[];
  answer: string;
  privateFieldsRedacted: true;
}

export async function analyzeUserPortfolio(
  userId: number,
  question: string,
): Promise<PortfolioResearchResult> {
  const res = await pool.query<{
    symbol: string;
    name: string;
    sector: string | null;
    qty: string | null;
    avg_price: string | null;
    current_price: string | null;
    as_of: string | null;
    nse_symbol: string | null;
    bse_code: string | null;
  }>(
    `SELECT c.symbol, c.name, c.sector, wi.qty::text, wi.avg_price::text,
            c.current_price::text, c.as_of::text, c.nse_symbol, c.bse_code
     FROM watchlists w
     JOIN watchlist_items wi ON wi.watchlist_id = w.id
     JOIN companies c ON c.id = wi.company_id
     WHERE w.user_id = $1 AND wi.qty IS NOT NULL AND wi.qty > 0
     ORDER BY wi.added_at DESC`,
    [userId],
  );

  // Aggregate duplicate symbols across watchlists deterministically
  const bySymbol = new Map<
    string,
    {
      symbol: string;
      name: string;
      sector: string;
      qty: number;
      costBasisSum: number;
      costQtySum: number;
      currentPrice: number | null;
      priceAsOf: string | null;
      exchange: "NSE" | "BSE" | "BOTH";
    }
  >();

  for (const r of res.rows) {
    const qty = Number(r.qty);
    if (!Number.isFinite(qty) || qty <= 0) continue;
    const avg = r.avg_price != null ? Number(r.avg_price) : null;
    const cur =
      r.current_price != null && Number(r.current_price) > 0
        ? Number(r.current_price)
        : null;
    const exchange: "NSE" | "BSE" | "BOTH" =
      r.nse_symbol && r.bse_code ? "BOTH" : r.bse_code ? "BSE" : "NSE";
    const existing = bySymbol.get(r.symbol);
    if (!existing) {
      bySymbol.set(r.symbol, {
        symbol: r.symbol,
        name: r.name,
        sector: r.sector || "Unknown",
        qty,
        costBasisSum: avg != null && Number.isFinite(avg) ? qty * avg : 0,
        costQtySum: avg != null && Number.isFinite(avg) ? qty : 0,
        currentPrice: cur,
        priceAsOf: r.as_of,
        exchange,
      });
    } else {
      existing.qty += qty;
      if (avg != null && Number.isFinite(avg)) {
        existing.costBasisSum += qty * avg;
        existing.costQtySum += qty;
      }
    }
  }

  let totalValue = 0;
  let valuedCount = 0;
  const preliminary = Array.from(bySymbol.values()).map((h) => {
    const mv =
      h.currentPrice != null
        ? Math.round(h.qty * h.currentPrice * 100) / 100
        : null;
    if (mv != null) {
      totalValue += mv;
      valuedCount++;
    }
    const hasCompleteCost =
      h.costQtySum > 0 && Math.abs(h.costQtySum - h.qty) < 1e-6;
    const avgPrice = hasCompleteCost
      ? Math.round((h.costBasisSum / h.costQtySum) * 100) / 100
      : null;
    const pnlPct =
      avgPrice != null && avgPrice > 0 && h.currentPrice != null
        ? Math.round(((h.currentPrice - avgPrice) / avgPrice) * 10000) / 100
        : null;
    return {
      symbol: h.symbol,
      name: h.name,
      sector: h.sector,
      qty: h.qty,
      avgPrice,
      currentPrice: h.currentPrice,
      priceAsOf: h.priceAsOf,
      exchange: h.exchange,
      marketValueInr: mv,
      unrealizedPnlPct: pnlPct,
    };
  });

  const holdings: PortfolioHoldingResult[] = preliminary
    .map((h) => ({
      ...h,
      weightPct:
        h.marketValueInr != null && totalValue > 0
          ? Math.round((h.marketValueInr / totalValue) * 10000) / 100
          : null,
    }))
    .sort((a, b) => (b.weightPct ?? -1) - (a.weightPct ?? -1));

  const valuedWeights = holdings
    .map((h) => h.weightPct)
    .filter((w): w is number => w != null);
  const top1ConcentrationPct =
    valuedWeights.length > 0 ? valuedWeights[0]! : null;
  const top3ConcentrationPct =
    valuedWeights.length > 0
      ? Math.round(valuedWeights.slice(0, 3).reduce((s, w) => s + w, 0) * 100) /
        100
      : null;

  const sectorMap = new Map<string, number>();
  for (const h of holdings) {
    if (h.marketValueInr != null) {
      sectorMap.set(
        h.sector,
        (sectorMap.get(h.sector) ?? 0) + h.marketValueInr,
      );
    }
  }
  const sectorWeights = Array.from(sectorMap.entries())
    .map(([sector, mv]) => ({
      sector,
      marketValueInr: Math.round(mv * 100) / 100,
      weightPct:
        totalValue > 0 ? Math.round((mv / totalValue) * 10000) / 100 : 0,
    }))
    .sort((a, b) => b.weightPct - a.weightPct);

  const answer =
    holdings.length === 0
      ? "No portfolio holdings with positive quantities were found for your account."
      : valuedCount === 0
        ? `Portfolio summary across ${holdings.length} holdings: current market prices are unavailable for valuation.`
        : `Portfolio summary across ${holdings.length} holdings (valued total ₹${totalValue.toFixed(2)}): top holding is ${holdings[0]!.symbol} at ${top1ConcentrationPct ?? 0}% weight; top 3 concentration is ${top3ConcentrationPct ?? 0}%.`;

  return {
    question,
    holdingCount: holdings.length,
    valuedHoldingCount: valuedCount,
    totalMarketValueInr: Math.round(totalValue * 100) / 100,
    top1ConcentrationPct,
    top3ConcentrationPct,
    sectorWeights,
    holdings,
    answer,
    privateFieldsRedacted: true,
  };
}
