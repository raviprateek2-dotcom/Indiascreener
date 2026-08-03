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

import type { CompanyDetail } from "./types";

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

  return (await res.json()) as CompanyDetail;
}
