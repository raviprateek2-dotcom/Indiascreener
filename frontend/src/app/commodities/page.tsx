/**
 * Commodities -- every real futures contract per symbol, not just the
 * nearest one shown in the homepage's CommoditiesWidget strip.
 *
 * Sort is URL-driven (?sort=symbol|price), same reasoning as /compare
 * and /funds: a sorted view is a shareable URL, not client state to
 * reconstruct. No fabricated price history or chart here -- every row
 * in one ingestion run shares a single timestamp (confirmed against
 * real data), so there is no real time series to plot yet.
 */

import type { Metadata } from "next";
import Link from "next/link";

import { Disclaimer } from "@/components/Disclaimer";
import { CommodityEquityMatrix } from "@/components/CommodityEquityMatrix";
import { EM_DASH, formatDate, formatRatio } from "@/lib/format";
import { fetchCommodities } from "@/lib/api";
import type { CommodityQuote } from "@/lib/types";

export const metadata: Metadata = {
  title: "Commodities",
  description:
    "Real futures contract prices across gold, silver, base metals, and energy, as reported by our data provider. Informational only — not investment advice.",
};

type SortKey = "symbol" | "price";

type PageProps = {
  searchParams: Promise<{ sort?: string }>;
};

function nearestPrice(quote: CommodityQuote): number {
  const price = quote.contracts[0]?.price;
  return price == null ? -Infinity : price;
}

function SortLink({
  label,
  value,
  active,
}: {
  label: string;
  value: SortKey;
  active: boolean;
}) {
  return (
    <Link
      href={`/commodities?sort=${value}`}
      aria-current={active ? "true" : undefined}
      className={
        active
          ? "rounded-md bg-elevated px-3 py-1.5 text-body text-text-primary"
          : "rounded-md px-3 py-1.5 text-body text-text-secondary transition-colors hover:bg-elevated hover:text-text-primary"
      }
    >
      {label}
    </Link>
  );
}

export default async function CommoditiesPage({ searchParams }: PageProps) {
  const { sort: rawSort } = await searchParams;
  const sort: SortKey = rawSort === "price" ? "price" : "symbol";

  const data = await fetchCommodities();
  const rows = [...data.commodities].sort((a, b) =>
    sort === "price" ? nearestPrice(b) - nearestPrice(a) : a.symbol.localeCompare(b.symbol),
  );

  return (
    <main className="mx-auto max-w-6xl px-6 py-10 lg:px-8 lg:py-14">
      <h1 className="font-display text-section-heading text-text-primary">Commodities</h1>
      <p className="pt-2 text-body text-text-secondary">
        Every real futures contract per symbol from the latest ingestion run.
      </p>

      <div className="flex gap-2 pt-6" role="group" aria-label="Sort commodities">
        <SortLink label="Symbol" value="symbol" active={sort === "symbol"} />
        <SortLink label="Price" value="price" active={sort === "price"} />
      </div>

      {rows.length === 0 ? (
        <p className="pt-8 text-body text-text-secondary">
          No commodity prices have been ingested yet.
        </p>
      ) : (
        <ul className="flex flex-col pt-6">
          {rows.map((quote) => (
            <li key={quote.symbol} className="border-b border-border/40 py-4 last:border-b-0">
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-body font-medium text-text-primary">{quote.symbol}</span>
                <span className="shrink-0 text-label uppercase text-text-secondary">
                  {quote.contracts.length} contract{quote.contracts.length === 1 ? "" : "s"}
                </span>
              </div>
              <div className="overflow-x-auto pt-2">
                <table className="w-full min-w-[420px] text-table-cell">
                  <thead>
                    <tr className="text-left text-label uppercase text-text-secondary">
                      <th className="py-1 font-normal">Expiry</th>
                      <th className="py-1 text-right font-normal">Price</th>
                      <th className="py-1 text-right font-normal">Volume</th>
                      <th className="py-1 text-right font-normal">As of</th>
                    </tr>
                  </thead>
                  <tbody>
                    {quote.contracts.map((contract, i) => (
                      <tr key={i} className="text-text-primary">
                        <td className="py-1">{contract.expiry_date ?? EM_DASH}</td>
                        <td className="py-1 text-right tabular-nums">
                          {contract.price == null ? EM_DASH : formatRatio(contract.price)}
                        </td>
                        <td className="py-1 text-right tabular-nums text-text-secondary">
                          {contract.volume ?? EM_DASH}
                        </td>
                        <td className="py-1 text-right text-text-secondary">
                          {formatDate(contract.as_of)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="pt-8">
        <CommodityEquityMatrix />
      </div>

      <Disclaimer />
    </main>
  );
}
