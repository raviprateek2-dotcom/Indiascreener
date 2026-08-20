/**
 * Same-origin proxy to the backend's price series endpoint.
 *
 * The chart's range selector has to refetch from the browser, and the
 * browser cannot use `INTERNAL_API_URL` — that's the container-network
 * address. The alternatives were a public backend URL plus CORS, or
 * this. This wins on three counts:
 *
 * - No new public env var, and no CORS configuration to get wrong.
 * - The backend's published port becomes optional rather than load
 *   bearing, so closing it during Prompt 9's hardening stays a safe
 *   change instead of breaking the chart.
 * - Same-origin means the request carries the app's own cookies and
 *   nothing else, rather than opening a second credentialled origin.
 *
 * Read-only and unauthenticated, matching the backend route it fronts:
 * price data is public, and CLAUDE.md rule 5 is satisfied by
 * construction since this only ever reads already-ingested data.
 */

import { NextResponse } from "next/server";

import { fetchPriceSeries } from "@/lib/api";

export async function GET(
  request: Request,
  context: { params: Promise<{ symbol: string }> },
) {
  const { symbol } = await context.params;
  const url = new URL(request.url);
  const range = url.searchParams.get("range") ?? undefined;
  const interval = url.searchParams.get("interval") ?? undefined;

  try {
    const series = await fetchPriceSeries(symbol, range, interval);
    if (series === null) {
      return NextResponse.json({ error: "Unknown company or range" }, { status: 404 });
    }
    return NextResponse.json(series);
  } catch {
    // The upstream error may carry internal hostnames; don't forward it.
    return NextResponse.json({ error: "Price data unavailable" }, { status: 502 });
  }
}
