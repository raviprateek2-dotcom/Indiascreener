import { z } from "zod";
import {
  BulkDealSchema,
  CompanyCaseStudyResponseSchema,
  CompanyDetailResponseSchema,
  CompanySearchItemSchema,
  DirectoryResponseSchema,
  FeedItemSchema,
  MarketIndicesResponseSchema,
  SavedScreenSchema,
  ScreenerQueryResponseSchema,
  SectorSummarySchema,
  StatusResponseSchema,
} from "./schemas";

const API_BASE =
  typeof window === "undefined"
    ? process.env.INDISCREENER_API_ORIGIN || "https://rea-screener.vercel.app"
    : "";

async function fetchValidated<T>(
  path: string,
  schema: z.ZodType<T>,
  init?: RequestInit,
  base = API_BASE,
): Promise<T> {
  const headers = new Headers(init?.headers);
  if (!headers.has("Accept")) headers.set("Accept", "application/json");
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers,
  });
  if (!res.ok) {
    if (res.status === 429) {
      const retryAfter = res.headers.get("Retry-After") || "30";
      throw new Error(
        `Rate limited on ${path} — please retry in ${retryAfter}s.`,
      );
    }
    let detail = "";
    try {
      const errBody = await res.json();
      detail = errBody?.error || errBody?.message || "";
    } catch {
      // ignore non-JSON error bodies
    }
    throw new Error(
      detail
        ? `${detail} (HTTP ${res.status})`
        : `API ${path} failed with HTTP ${res.status}`,
    );
  }
  const json = await res.json();
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    throw new Error(
      `Schema validation failed for ${path}: ${parsed.error.issues[0]?.message || "Invalid payload"}`,
    );
  }
  return parsed.data;
}

export const defaultScreenSort = "market_cap";

export const api = {
  getStatus: () => fetchValidated("/api/v1/status", StatusResponseSchema),
  getStatusInventory: () =>
    fetchValidated(
      "/api/v1/status/inventory",
      z.object({
        generatedAt: z.string(),
        schedules: z.array(
          z.object({
            name: z.string(),
            cron: z.string(),
            timeIst: z.string(),
            fn: z.string(),
            scope: z.string(),
          }),
        ),
        tables: z.array(
          z.object({
            key: z.string(),
            label: z.string(),
            category: z.string(),
            storage: z.string(),
            source: z.string(),
            schedule: z.string(),
            automation: z.string(),
            rowCount: z.number().nullable(),
            lastUpdated: z.string().nullable(),
            queryStatus: z.string().optional(),
          }),
        ),
      }),
    ),
  searchCompanies: (q: string, signal?: AbortSignal) =>
    fetchValidated(
      `/api/v1/companies/search?q=${encodeURIComponent(q)}`,
      z.array(CompanySearchItemSchema),
      signal ? { signal } : undefined,
    ),
  getMarketOverview: () =>
    fetchValidated(
      "/api/v1/companies/market/indices",
      MarketIndicesResponseSchema,
    ),
  getSectors: () =>
    fetchValidated(
      "/api/v1/companies/sectors/all",
      z.array(SectorSummarySchema),
    ),
  getDirectory: (params: URLSearchParams) =>
    fetchValidated(
      `/api/v1/companies?${params.toString()}`,
      DirectoryResponseSchema,
    ),
  getCompany: (
    symbol: string,
    reporting: "consolidated" | "standalone" = "consolidated",
  ) =>
    fetchValidated(
      `/api/v1/companies/${encodeURIComponent(symbol)}?reporting=${reporting}`,
      CompanyDetailResponseSchema,
    ),
  getCaseStudy: (symbol: string, signal?: AbortSignal) =>
    fetchValidated(
      `/api/v1/companies/${encodeURIComponent(symbol)}/case-study`,
      CompanyCaseStudyResponseSchema,
      signal ? { signal } : undefined,
    ),
  getFeed: (limit = 6) =>
    fetchValidated(`/api/v1/feed?limit=${limit}`, z.array(FeedItemSchema)),
  getBulkDeals: () =>
    fetchValidated(
      "/api/v1/companies/intel/bulk-deals",
      z.array(BulkDealSchema),
    ),
  getSavedScreens: () =>
    fetchValidated("/api/v1/screener/prebuilt", z.array(SavedScreenSchema)),
  runScreenQuery: (
    formula: string,
    sortBy: string = defaultScreenSort,
    request?: {
      base?: string;
      headers?: HeadersInit;
      signal?: AbortSignal;
    },
  ) => {
    const headers = new Headers(request?.headers);
    headers.set("Content-Type", "application/json");
    return fetchValidated(
      "/api/v1/screener/run",
      ScreenerQueryResponseSchema,
      {
        method: "POST",
        headers,
        cache: "no-store",
        redirect: request?.base ? "error" : undefined,
        signal: request?.signal,
        body: JSON.stringify({
          formula,
          limit: 50,
          sortBy,
          sortOrder: sortBy === "pe_ratio" ? "ASC" : "DESC",
          includeDailyMove: true,
        }),
      },
      request?.base,
    );
  },
};
