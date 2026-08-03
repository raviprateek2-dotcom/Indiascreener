/**
 * Sector peers — BUILD_PLAN.md Prompt 5, section 8.
 *
 * A dense table, matching the financials treatment: this is a
 * scan-and-compare surface, not reading material.
 *
 * Two deliberate restraints:
 *
 * 1. **No ranking, scoring, or "undervalued relative to peers" framing.**
 *    A lower P/E than a sector peer is a fact; what it means is a
 *    judgement, and the difference is the whole line this tool refuses
 *    to cross. Peers are ordered by market cap — a neutral, factual
 *    ordering the backend already applies — not by any attractiveness
 *    measure.
 * 2. **No highlighting of "best" or "worst" values per column.** Colour
 *    coding a column would be exactly that judgement rendered visually.
 *
 * Peer selection is sector-based within the Nifty 100, which is a real
 * limitation rather than a neutral choice: a conglomerate's listed
 * sector may not describe what it actually competes in. Said plainly
 * under the table rather than left for the reader to infer.
 */

import Link from "next/link";

import { EM_DASH, formatIndianCurrencyScaled, formatRatio } from "@/lib/format";
import type { Peer } from "@/lib/types";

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
  sector,
}: {
  peers: Peer[];
  sector: string | null;
}) {
  return (
    <section className="flex flex-col gap-5 pt-10" aria-labelledby="peers-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="peers-heading" className="font-display text-section-heading text-text-primary">
          Sector peers
        </h2>
        {sector ? (
          <span className="text-label uppercase text-text-secondary">{sector}</span>
        ) : null}
      </div>

      {peers.length === 0 ? (
        <p className="rounded-md border border-border bg-surface px-4 py-6 text-body text-text-secondary">
          {sector
            ? `No other Nifty 100 company is listed under ${sector}.`
            : "No sector is recorded for this company, so peers can't be identified."}
        </p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-max border-collapse text-table-cell">
              <caption className="sr-only">
                Sector peers within the Nifty 100, ordered by market capitalisation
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
                        href={`/company/${peer.symbol}`}
                        className="text-text-primary underline decoration-border underline-offset-4 transition-colors hover:decoration-accent"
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
            Peers are other Nifty 100 companies sharing this company&apos;s listed
            sector, ordered by market capitalisation. A listed sector doesn&apos;t
            always describe what a company actually competes in, so treat this
            as a starting point rather than a definitive peer set.
          </p>
        </>
      )}
    </section>
  );
}
