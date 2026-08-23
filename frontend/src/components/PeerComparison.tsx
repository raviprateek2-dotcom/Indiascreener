/**
 * Industry peers — BUILD_PLAN.md Prompt 5, section 8; percentile bands
 * added in Prompt 18a.
 *
 * A dense table, matching the financials treatment: this is a
 * scan-and-compare surface, not reading material.
 *
 * Two deliberate restraints:
 *
 * 1. **No ranking, scoring, or "undervalued relative to peers" framing.**
 *    A lower P/E than an industry peer is a fact; what it means is a
 *    judgement, and the difference is the whole line this tool refuses
 *    to cross. Peers are ordered by market cap — a neutral, factual
 *    ordering the backend already applies — not by any attractiveness
 *    measure. The percentile strip below is the same idea applied per
 *    metric: "beats N% of peers" is a real, checkable fact, never
 *    blended across metrics into one score (BUILD_PLAN_V2 Prompt 18's
 *    kill criterion — no first-party score/0-10 scale reaching a
 *    rendered page).
 * 2. **No highlighting of "best" or "worst" values per column.** Colour
 *    coding a column would be exactly that judgement rendered visually.
 *    The percentile bars are neutral-toned for the same reason — a
 *    fill position, not a green/red verdict.
 *
 * Peer selection is industry-based within the Nifty 500, which is a
 * real limitation rather than a neutral choice: a conglomerate's listed
 * industry classification may not describe everything it competes in.
 * Said plainly under the table rather than left for the reader to
 * infer. (Company.sector, an older field on this same record, has never
 * had a real data source — see company_detail.py's build_peers_section
 * docstring — which is why industry is what both grouping and this
 * copy use.)
 */

import Link from "next/link";

import { EM_DASH, formatIndianCurrencyScaled, formatMetricValue, formatRatio } from "@/lib/format";
import { createStockSlug } from "@/lib/slugify";
import type { Peer, PeerPercentile } from "@/lib/types";

function PercentileBar({ percentile }: { percentile: PeerPercentile }) {
  const pct = Math.max(0, Math.min(100, percentile.percentile));
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-body text-text-primary">{percentile.display_name}</span>
        <span className="tabular-nums text-body text-text-secondary">
          {formatMetricValue(percentile.value, percentile.unit)}
        </span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-border/50">
        <div
          className="h-1.5 rounded-full bg-text-secondary"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-label text-text-secondary">
        Beats {Math.round(percentile.percentile)}% of {percentile.peer_count} industry peers ·
        median {formatMetricValue(percentile.peer_median, percentile.unit)}
      </span>
    </div>
  );
}

function PeerPercentileBands({ percentiles }: { percentiles: PeerPercentile[] }) {
  if (percentiles.length === 0) {
    return null;
  }
  return (
    <div
      className="grid grid-cols-1 gap-5 rounded-md border border-border bg-surface p-5 sm:grid-cols-2"
      aria-label="Percentile position among industry peers, one metric at a time"
    >
      {percentiles.map((p) => (
        <PercentileBar key={p.metric} percentile={p} />
      ))}
    </div>
  );
}

function Cell({ value }: { value: string }) {
  return (
    <td
      className={[
        "px-4 py-2.5 text-right tabular-nums",
        value === EM_DASH ? "text-text-secondary" : "text-text-primary",
      ].join(" ")}
    >
      {value}
    </td>
  );
}

export function PeerComparison({
  peers,
  industry,
  percentiles,
}: {
  peers: Peer[];
  industry: string | null;
  percentiles: PeerPercentile[];
}) {
  return (
    <section className="flex flex-col gap-4 pt-0" aria-labelledby="peers-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="peers-heading" className="font-display text-section-heading text-text-primary">
          Industry peers
        </h2>
        {industry ? (
          <span className="text-label uppercase text-text-secondary">{industry}</span>
        ) : null}
      </div>

      {peers.length === 0 ? (
        <p className="rounded-md border border-border bg-surface px-4 py-6 text-body text-text-secondary">
          {industry
            ? `No other company in our universe is listed under ${industry}, or there are too few for a meaningful comparison.`
            : "No industry classification is recorded for this company, so peers can't be identified."}
        </p>
      ) : (
        <>
          <PeerPercentileBands percentiles={percentiles} />
          <div className="overflow-x-auto">
            <table className="w-full min-w-max border-collapse text-table-cell">
              <caption className="sr-only">
                Industry peers within our universe, ordered by market capitalisation
              </caption>
              <thead>
                <tr className="border-b border-border">
                  <th
                    scope="col"
                    className="py-2 pr-6 text-left text-label uppercase text-text-secondary"
                  >
                    Company
                  </th>
                  {["Market cap", "P/E", "P/B"].map((label) => (
                    <th
                      key={label}
                      scope="col"
                      className="px-4 py-2 text-right text-label uppercase text-text-secondary"
                    >
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {peers.map((peer) => (
                  <tr key={peer.symbol} className="border-b border-border/40">
                    <th scope="row" className="py-2.5 pr-6 text-left font-normal">
                      <Link
                        href={`/stocks/${createStockSlug(peer.symbol, peer.name)}`}
                        className="truncate font-medium text-text-primary underline decoration-border/50 underline-offset-4 hover:decoration-accent"
                      >
                        {peer.name}
                      </Link>
                      <span className="ml-2 tabular-nums text-text-secondary">
                        {peer.symbol}
                      </span>
                    </th>
                    <Cell value={formatIndianCurrencyScaled(peer.market_cap)} />
                    <Cell value={formatRatio(peer.pe)} />
                    <Cell value={formatRatio(peer.ptb)} />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-body text-text-secondary">
            Peers are other companies in our universe sharing this company&apos;s listed
            industry classification, ordered by market capitalisation. A listed
            industry doesn&apos;t always describe what a company actually competes
            in, so treat this as a starting point rather than a definitive peer
            set. Percentile bands only show for metrics where at least 3 other
            real peers have data.
          </p>
        </>
      )}
    </section>
  );
}
