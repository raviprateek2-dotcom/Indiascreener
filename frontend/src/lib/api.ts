/**
 * Server-side API access for server-rendered pages.
 *
 * `INTERNAL_API_URL` is the container-to-container address set in
 * docker-compose.yml (http://backend:8000). It is read at call time
 * rather than module scope so a missing value surfaces as a real error
 * on the request that needed it, instead of silently baking an
 * undefined base URL into the build.
 *
 * These functions must only ever run on the server. They are not
 * guarded by "server-only" as a package dependency, but they are called
 * exclusively from async server components — do not import them into a
 * "use client" module.
 */

import type * as types from "./types";
import type {
  ArticleDetail,
  ArticleList,
  Briefing,
  Commodities,
  CompanyDetail,
  CustomCompare,
  FundCategories,
  FundCategoryResult,
  FundDetail,
  FundSearchResult,
  FundSort,
  FundTopPerformers,
  GlossaryList,
  Heatmap,
  Ipos,
  MarketPulse,
  Movers,
  PriceSeries,
  QuickScreen,
} from "./types";
import { z } from "zod";
import * as schemas from "./schemas";

function apiBaseUrl(): string {
  const url = process.env.INTERNAL_API_URL;
  if (!url) {
    throw new Error(
      "INTERNAL_API_URL is not set — server-side API calls cannot be made.",
    );
  }
  return url.replace(/\/$/, "");
}

/**
 * Returns null for a 404 (unknown symbol) so the caller can render a
 * proper not-found page; throws on any other failure rather than
 * returning partial or empty data, which would be indistinguishable
 * from a company that genuinely has no data.
 */
export async function fetchCompanyDetail(
  symbol: string,
): Promise<CompanyDetail | null> {
  const res = await fetch(
    `${apiBaseUrl()}/companies/${encodeURIComponent(symbol.toUpperCase())}`,
    {
      // Company fundamentals change on ingest cadence, not per request.
      // A short revalidate keeps the page server-rendered and fresh
      // without hammering the backend on every view.
      next: { revalidate: 300 },
    },
  );

  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(
      `Company detail request failed for ${symbol}: ${res.status} ${res.statusText}`,
    );
  }

  return schemas.companyDetailSchema.parse(await res.json()) as CompanyDetail;
}

/**
 * Returns null for 404 (unknown company) and 400 (unknown range) — both
 * are "that series doesn't exist", which the caller renders as an empty
 * chart rather than an error page. Other failures throw.
 */
export async function fetchPriceSeries(
  symbol: string,
  range?: string,
  interval?: string,
): Promise<PriceSeries | null> {
  const params = new URLSearchParams();
  if (range) params.set("range", range);
  if (interval) params.set("interval", interval);
  const query = params.toString() ? `?${params.toString()}` : "";
  const res = await fetch(
    `${apiBaseUrl()}/companies/${encodeURIComponent(symbol.toUpperCase())}/prices${query}`,
    { next: { revalidate: 300 } },
  );

  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) {
    throw new Error(
      `Price series request failed for ${symbol}: ${res.status} ${res.statusText}`,
    );
  }

  return schemas.priceSeriesSchema.parse(await res.json()) as PriceSeries;
}

/**
 * Home-page sections are fetched independently and each may fail on its
 * own: they have different refresh cadences and ingestion paths, so one
 * empty section shouldn't blank the page. Callers use Promise.allSettled
 * and render what resolved.
 */
async function fetchSection<T>(path: string, label: string, schema: z.ZodType<T>): Promise<T> {
  const res = await fetch(`${apiBaseUrl()}${path}`, { next: { revalidate: 300 } });
  if (!res.ok) {
    throw new Error(`${label} request failed: ${res.status} ${res.statusText}`);
  }
  return schema.parse(await res.json());
}

export function fetchMarketIndices(): Promise<z.infer<typeof schemas.marketIndicesSchema>> {
  return fetchSection("/market/indices", "Market indices", schemas.marketIndicesSchema);
}

export function fetchMarketBreadth(): Promise<z.infer<typeof schemas.marketBreadthSchema>> {
  return fetchSection("/market/breadth", "Market breadth", schemas.marketBreadthSchema);
}

export function fetchHeatmap(index?: string, sector?: string): Promise<Heatmap> {
  const params = new URLSearchParams();
  if (index && index !== "all") params.set("index", index);
  if (sector && sector !== "all") params.set("sector", sector);
  const qs = params.toString() ? `?${params.toString()}` : "";
  return fetchSection<Heatmap>(`/market/heatmap${qs}`, "Heatmap", schemas.heatmapSchema);
}

export function fetchMovers(capTier?: string): Promise<Movers> {
  const qs = capTier && capTier !== "all" ? `?cap_tier=${encodeURIComponent(capTier)}` : "";
  return fetchSection<Movers>(`/market/movers${qs}`, "Movers", schemas.moversSchema);
}

export function fetchMarketPulse(): Promise<MarketPulse> {
  // PulseSection generic was simplified during code generation, fallback to manual parse if needed or use schema
  return fetchSection<MarketPulse>("/market/pulse", "Market pulse", schemas.marketPulseSchema);
}

export function fetchIpos(): Promise<Ipos> {
  return fetchSection<Ipos>("/market/ipos", "IPOs", schemas.iposSchema);
}

export function fetchCommodities(): Promise<Commodities> {
  return fetchSection<Commodities>("/market/commodities", "Commodities", schemas.commoditiesSchema);
}

export function fetchBriefing(): Promise<Briefing> {
  return fetchSection<Briefing>("/market/briefing", "Briefing", schemas.briefingSchema);
}

export function fetchQuickScreens(): Promise<QuickScreen[]> {
  return fetchSection<QuickScreen[]>("/screener/presets/live", "Quick screens", z.array(schemas.quickScreenSchema));
}

export function fetchFundSearch(query: string, sort?: FundSort): Promise<FundSearchResult> {
  const params = new URLSearchParams({ q: query });
  if (sort) params.set("sort", sort);
  return fetchSection<FundSearchResult>(`/funds/search?${params}`, "Fund search", schemas.fundSearchResultSchema);
}

export function fetchFundCategories(): Promise<FundCategories> {
  return fetchSection<FundCategories>("/funds/categories", "Fund categories", schemas.fundCategoriesSchema);
}

export function fetchFundsByCategory(
  schemeType: string,
  sort?: FundSort,
): Promise<FundCategoryResult> {
  const params = sort ? `?sort=${encodeURIComponent(sort)}` : "";
  return fetchSection<FundCategoryResult>(
    `/funds/categories/${encodeURIComponent(schemeType)}${params}`,
    "Funds by category",
    schemas.fundCategoryResultSchema,
  );
}

export function fetchTopPerformers(period = "1y"): Promise<FundTopPerformers> {
  return fetchSection<FundTopPerformers>(
    `/funds/top?period=${encodeURIComponent(period)}`,
    "Top performers",
    schemas.fundTopPerformersSchema,
  );
}

/** Null for an unknown fund id, so the caller can render notFound(). */
export async function fetchFundDetail(fundId: string): Promise<FundDetail | null> {
  const res = await fetch(`${apiBaseUrl()}/funds/${encodeURIComponent(fundId)}`, {
    next: { revalidate: 300 },
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Fund request failed for ${fundId}: ${res.status} ${res.statusText}`);
  }
  return schemas.fundDetailSchema.parse(await res.json()) as FundDetail;
}

export const MIN_COMPARE_SYMBOLS = 2;
export const MAX_COMPARE_SYMBOLS = 4;

/**
 * Returns null for a 400 — the backend rejects anything outside 2-4
 * distinct symbols, and that's a user-correctable input problem, not a
 * server failure worth an error page. Any other non-OK status still
 * throws.
 */
export async function fetchCustomCompare(
  symbols: string[],
): Promise<CustomCompare | null> {
  const query = encodeURIComponent(symbols.join(","));
  const res = await fetch(`${apiBaseUrl()}/companies/compare/custom?symbols=${query}`, {
    next: { revalidate: 300 },
  });

  if (res.status === 400) return null;
  if (!res.ok) {
    throw new Error(
      `Custom compare request failed for ${symbols.join(",")}: ${res.status} ${res.statusText}`,
    );
  }

  return schemas.customCompareSchema.parse(await res.json()) as CustomCompare;
}

// --- learning layer -------------------------------------------------------
// GET /learn/* is public, but these still go through the server (like every
// other page here) rather than the client-side proxy -- /learn is a
// server-rendered page, same reasoning as /funds.

/** Unfiltered when `q` is omitted -- a few dozen rows, safe to list whole. */
export function fetchGlossaryList(q?: string): Promise<GlossaryList> {
  const query = q ? `?q=${encodeURIComponent(q)}` : "";
  return fetchSection<GlossaryList>(`/learn/glossary${query}`, "Glossary", schemas.glossaryListSchema);
}

export function fetchArticleList(): Promise<ArticleList> {
  return fetchSection<ArticleList>("/learn/articles", "Article index", schemas.articleListSchema);
}

/** Null for an unknown slug, so the caller can render notFound(). */
export async function fetchArticleDetail(slug: string): Promise<ArticleDetail | null> {
  const res = await fetch(
    `${apiBaseUrl()}/learn/articles/${encodeURIComponent(slug)}`,
    { next: { revalidate: 300 } },
  );
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Article request failed for ${slug}: ${res.status} ${res.statusText}`);
  }
  return schemas.articleDetailSchema.parse(await res.json()) as ArticleDetail;
}

// --- Institutional Financial Terminal APIs ---------------------------------

export async function fetchCompanyForensics(symbol: string): Promise<types.CompanyForensicsResponse | null> {
  const res = await fetch(`${apiBaseUrl()}/companies/${encodeURIComponent(symbol.toUpperCase())}/forensics`, {
    next: { revalidate: 300 },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Forensics failed for ${symbol}: ${res.status}`);
  return (await res.json()) as types.CompanyForensicsResponse;
}

export async function fetchCompanyValuationModels(
  symbol: string,
  wacc?: number,
  terminalGrowth?: number,
  revenueGrowth?: number,
): Promise<types.ValuationModelsResponse | null> {
  const params = new URLSearchParams();
  if (wacc !== undefined) params.set("wacc", String(wacc));
  if (terminalGrowth !== undefined) params.set("terminal_growth", String(terminalGrowth));
  if (revenueGrowth !== undefined) params.set("revenue_growth", String(revenueGrowth));

  const qs = params.toString() ? `?${params.toString()}` : "";
  const res = await fetch(`${apiBaseUrl()}/companies/${encodeURIComponent(symbol.toUpperCase())}/valuation-models${qs}`, {
    next: { revalidate: 300 },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Valuation models failed for ${symbol}: ${res.status}`);
  return (await res.json()) as types.ValuationModelsResponse;
}

export async function fetchCompanyValuationBands(symbol: string): Promise<types.ValuationBandsResponse | null> {
  const res = await fetch(`${apiBaseUrl()}/companies/${encodeURIComponent(symbol.toUpperCase())}/valuation-bands`, {
    next: { revalidate: 300 },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Valuation bands failed for ${symbol}: ${res.status}`);
  return (await res.json()) as types.ValuationBandsResponse;
}

export async function fetchRebasedCompare(
  symbols: string[],
  range = "1y",
): Promise<types.RebasedCompareResponse | null> {
  const query = encodeURIComponent(symbols.join(","));
  const res = await fetch(`${apiBaseUrl()}/companies/compare/rebased?symbols=${query}&range=${range}`, {
    next: { revalidate: 300 },
  });
  if (!res.ok) return null;
  return (await res.json()) as types.RebasedCompareResponse;
}

export async function fetchSectorMatrix(): Promise<types.SectorMatrixResponse> {
  const res = await fetch(`${apiBaseUrl()}/market/sectors/matrix`, {
    next: { revalidate: 180 },
  });
  if (!res.ok) throw new Error(`Sector matrix failed: ${res.status}`);
  return (await res.json()) as types.SectorMatrixResponse;
}

export async function fetchInstitutionalFlows(): Promise<types.InstitutionalFlowResponse> {
  const res = await fetch(`${apiBaseUrl()}/market/institutional-flows`, {
    next: { revalidate: 300 },
  });
  if (!res.ok) throw new Error(`Institutional flows failed: ${res.status}`);
  return (await res.json()) as types.InstitutionalFlowResponse;
}

export async function fetchTechnicalSignals(): Promise<types.TechnicalSignalsResponse> {
  const res = await fetch(`${apiBaseUrl()}/market/technical-signals`, {
    next: { revalidate: 120 },
  });
  if (!res.ok) throw new Error(`Technical signals failed: ${res.status}`);
  return (await res.json()) as types.TechnicalSignalsResponse;
}

export async function fetchCompanyAnalyst(
  symbol: string,
): Promise<types.AnalystSummaryResponse | null> {
  const res = await fetch(`${apiBaseUrl()}/companies/${encodeURIComponent(symbol.toUpperCase())}/analyst`, {
    next: { revalidate: 300 },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Analyst summary failed: ${res.status}`);
  return (await res.json()) as types.AnalystSummaryResponse;
}

export async function fetchCompanyForecasts(
  symbol: string,
): Promise<types.ForecastsResponse | null> {
  const res = await fetch(`${apiBaseUrl()}/companies/${encodeURIComponent(symbol.toUpperCase())}/forecasts`, {
    next: { revalidate: 300 },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Forecasts fetch failed: ${res.status}`);
  return (await res.json()) as types.ForecastsResponse;
}

export async function fetchCompanyWhatChanged(
  symbol: string,
): Promise<types.WhatChangedResponse | null> {
  const res = await fetch(`${apiBaseUrl()}/companies/${encodeURIComponent(symbol.toUpperCase())}/what-changed`, {
    next: { revalidate: 300 },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`What-changed fetch failed for ${symbol}: ${res.status}`);
  return (await res.json()) as types.WhatChangedResponse;
}

export async function fetchCompanySnapshotScores(
  symbol: string,
): Promise<types.InvestmentSnapshotResponse | null> {
  const res = await fetch(`${apiBaseUrl()}/companies/${encodeURIComponent(symbol.toUpperCase())}/snapshot-scores`, {
    next: { revalidate: 300 },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Snapshot scores fetch failed for ${symbol}: ${res.status}`);
  return (await res.json()) as types.InvestmentSnapshotResponse;
}


export async function fetchBulkBlockDeals(limit = 50): Promise<types.BulkBlockDealsResponse> {
  const res = await fetch(`${apiBaseUrl()}/market/deals?limit=${limit}`, {
    next: { revalidate: 120 },
  });
  if (!res.ok) throw new Error(`Bulk block deals fetch failed: ${res.status}`);
  return (await res.json()) as types.BulkBlockDealsResponse;
}

export async function fetchSuperInvestors(): Promise<types.SuperInvestorsResponse> {
  const res = await fetch(`${apiBaseUrl()}/market/super-investors`, {
    next: { revalidate: 300 },
  });
  if (!res.ok) throw new Error(`Super investors fetch failed: ${res.status}`);
  return (await res.json()) as types.SuperInvestorsResponse;
}

export async function fetchSuperInvestorDetail(
  slug: string,
): Promise<types.SuperInvestorDetailResponse | null> {
  const res = await fetch(`${apiBaseUrl()}/market/super-investors/${encodeURIComponent(slug)}`, {
    next: { revalidate: 300 },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Super investor detail fetch failed: ${res.status}`);
  return (await res.json()) as types.SuperInvestorDetailResponse;
}

export async function fetchMarketCorporateActions(
  daysAhead = 45,
  daysPast = 90,
  limit = 100,
): Promise<types.MarketCorporateActionsResponse> {
  const res = await fetch(
    `${apiBaseUrl()}/market/corporate-actions?days_ahead=${daysAhead}&days_past=${daysPast}&limit=${limit}`,
    {
      next: { revalidate: 300 },
    },
  );
  if (!res.ok) throw new Error(`Market corporate actions fetch failed: ${res.status}`);
  return (await res.json()) as types.MarketCorporateActionsResponse;
}

export async function fetchCompanySegments(
  symbol: string,
): Promise<types.SegmentalRevenueResponse | null> {
  const res = await fetch(`${apiBaseUrl()}/companies/${encodeURIComponent(symbol.toUpperCase())}/segments`, {
    next: { revalidate: 300 },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Segmental revenue fetch failed: ${res.status}`);
  return (await res.json()) as types.SegmentalRevenueResponse;
}

export async function fetchPortfolioDoctor(): Promise<types.PortfolioDoctorResponse> {
  const res = await fetch(`/api/backend/portfolio/doctor`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Portfolio doctor fetch failed: ${res.status}`);
  return (await res.json()) as types.PortfolioDoctorResponse;
}






