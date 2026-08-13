/**
 * IPO tracker -- BUILD_PLAN.md Prompt 6.
 *
 * Scoped to what `content.ipo_data` actually stores. The IndianAPI
 * parser extracts more than the table keeps -- issue price, listing
 * price, listing gains, listing date and the SME flag are all dropped at
 * ingestion, with min/max folded into a `price_band` string. **Listing
 * gains are therefore not shown**, because showing them would require
 * inventing them. That's a schema change, noted in PROJECT_STATUS.md,
 * not something to paper over here.
 *
 * No "hot IPO" framing, no subscription-multiple hype, no ordering by
 * anything other than name. An IPO tracker that ranks by excitement is
 * making a recommendation.
 */

import Link from "next/link";

import { EM_DASH, formatDate } from "@/lib/format";
import type { Ipo } from "@/lib/types";

function IpoRow({ ipo }: { ipo: Ipo }) {
  return (
    <li className="flex flex-col gap-1 border-b border-border/40 py-3 last:border-b-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        {/* Linked only where a company page exists. The backend nulls
            the symbol unless it matched core.companies, so this can't
            produce a dead link. */}
        {ipo.symbol ? (
          <Link
            href={`/stocks/${ipo.symbol}`}
            className="text-body text-text-primary underline decoration-border underline-offset-4 transition-colors hover:decoration-accent"
          >
            {ipo.company_name}
          </Link>
        ) : (
          <span className="text-body text-text-primary">{ipo.company_name}</span>
        )}
        <span className="text-table-cell tabular-nums text-text-secondary">
          {ipo.price_band ?? EM_DASH}
        </span>
      </div>
      <div className="flex flex-wrap gap-x-4 text-label uppercase text-text-secondary">
        {ipo.issue_size ? <span>{ipo.issue_size}</span> : null}
        {ipo.open_date || ipo.close_date ? (
          <span className="tabular-nums">
            {ipo.open_date && ipo.close_date
              ? `${formatDate(ipo.open_date)} — ${formatDate(ipo.close_date)}`
              : ipo.open_date
                ? `Opens ${formatDate(ipo.open_date)}`
                : `Closes ${formatDate(ipo.close_date)}`}
          </span>
        ) : null}
      </div>
    </li>
  );
}

function Column({ heading, ipos }: { heading: string; ipos: Ipo[] }) {
  return (
    <div className="flex flex-1 flex-col gap-2">
      <h3 className="text-label uppercase text-text-secondary">{heading}</h3>
      {ipos.length === 0 ? (
        <p className="text-body text-text-secondary">
          No {heading.toLowerCase()} IPOs have been ingested.
        </p>
      ) : (
        <ul className="flex flex-col">
          {ipos.slice(0, 3).map((ipo) => (
            <IpoRow key={ipo.company_name} ipo={ipo} />
          ))}
          {ipos.length > 3 && (
            <li className="py-2 text-label text-text-secondary">
              + {ipos.length - 3} more {heading.toLowerCase()}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

export function IpoTracker({ upcoming, listed }: { upcoming: Ipo[]; listed: Ipo[] }) {
  return (
    <section className="flex flex-col gap-5 pt-10" aria-labelledby="ipo-heading">
      <h2 id="ipo-heading" className="font-display text-section-heading text-text-primary">
        IPOs
      </h2>
      <div className="flex flex-col gap-8 lg:flex-row lg:gap-10">
        <Column heading="Upcoming" ipos={upcoming} />
        <Column heading="Listed" ipos={listed} />
      </div>
    </section>
  );
}
