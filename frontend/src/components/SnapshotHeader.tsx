/**
 * Company detail page snapshot header — BUILD_PLAN.md Prompt 5.
 *
 * Design intent (docs/DESIGN_SYSTEM.md): the CMP is the single
 * most-looked-at number on the page, so it gets hero sizing but stays in
 * the `sans` family with `tabular-nums` — scan speed over the display
 * serif, which is reserved for the company name and section headings.
 *
 * The metric grid uses `tabular-nums` throughout so values line up
 * vertically across rows. screener.in's tables don't do this and it's
 * one of the details that reads as polish immediately.
 */

import { CompanyLogo } from "./CompanyLogo";
import { Delta } from "./Delta";
import { KeyMetricsHeader } from "./KeyMetricsHeader";
import { formatCurrency, formatDate } from "@/lib/format";
import type { CompanyDetail } from "@/lib/types";

function ExchangeBadge({ label }: { label: string }) {
  return (
    <span className="rounded border border-border px-1.5 py-0.5 text-label text-text-secondary">
      {label}
    </span>
  );
}

export function SnapshotHeader({ company }: { company: CompanyDetail }) {
  const { snapshot } = company;

  return (
    <header className="flex flex-col gap-4 border-b border-border pb-5">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <CompanyLogo symbol={company.symbol} name={company.name} size={40} />
          <h1 className="font-display text-section-heading text-text-primary">
            {company.name}
          </h1>
          <span className="text-body tabular-nums text-text-secondary">
            {company.symbol}
          </span>
          <span className="flex gap-1.5">
            {company.exchange_nse ? <ExchangeBadge label="NSE" /> : null}
            {company.exchange_bse ? <ExchangeBadge label="BSE" /> : null}
          </span>
        </div>
        {company.sector ? (
          <p className="text-body text-text-secondary">
            {company.sector}
            {company.industry ? ` · ${company.industry}` : null}
            {company.listing_date ? ` · Listed ${formatDate(company.listing_date)}` : null}
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
        <span className="text-hero tabular-nums text-text-primary">
          {formatCurrency(snapshot.cmp)}
        </span>
        {snapshot.day_change_abs !== null && snapshot.day_change_pct !== null ? (
          <span className="flex items-baseline gap-2 text-card-heading">
            <Delta value={snapshot.day_change_abs} format="absolute" />
            <Delta value={snapshot.day_change_pct} format="percent" />
          </span>
        ) : (
          <span className="text-body text-text-secondary">
            Day change unavailable
          </span>
        )}
        {snapshot.as_of ? (
          <span className="text-label text-text-secondary">
            as of {formatDate(snapshot.as_of)}
          </span>
        ) : null}
        {snapshot.book_value_per_share !== null ? (
          <span className="text-label text-text-secondary">
            Book value{" "}
            <span className="tabular-nums text-text-primary">
              {formatCurrency(snapshot.book_value_per_share)}
            </span>
          </span>
        ) : null}
        {snapshot.dividend_yield_available ? (
          <span className="text-label text-text-secondary">
            Div yield{" "}
            <span className="tabular-nums text-text-primary">
              {snapshot.dividend_yield !== null
                ? `${snapshot.dividend_yield.toFixed(2)}%`
                : "0.00%"}
            </span>
          </span>
        ) : null}
      </div>

      <KeyMetricsHeader symbol={company.symbol} initialKeyMetrics={company.key_metrics} />
    </header>
  );
}
