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

import { Delta } from "./Delta";
import {
  formatCurrency,
  formatDate,
  formatIndianCurrencyScaled,
  formatPercent,
  formatRatio,
  EM_DASH,
} from "@/lib/format";
import type { CompanyDetail } from "@/lib/types";

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-label uppercase text-text-secondary">{label}</dt>
      <dd className="text-card-heading tabular-nums text-text-primary">{value}</dd>
    </div>
  );
}

function ExchangeBadge({ label }: { label: string }) {
  return (
    <span className="rounded border border-border px-1.5 py-0.5 text-label text-text-secondary">
      {label}
    </span>
  );
}

export function SnapshotHeader({ company }: { company: CompanyDetail }) {
  const { snapshot } = company;

  // `dividend_yield_available` is the backend's explicit signal that
  // dividend data was actually ingested. Deriving this from
  // `dividend_yield === null` instead would conflate "we don't know"
  // with "genuinely pays nothing" — a distinction that matters to
  // someone screening for income.
  const dividendYield = snapshot.dividend_yield_available
    ? formatPercent(snapshot.dividend_yield)
    : EM_DASH;

  return (
    <header className="flex flex-col gap-6 border-b border-border pb-8">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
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
      </div>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 lg:grid-cols-4">
        <Metric
          label="Market cap"
          value={formatIndianCurrencyScaled(snapshot.market_cap)}
        />
        <Metric label="P/E" value={formatRatio(snapshot.pe)} />
        <Metric label="P/B" value={formatRatio(snapshot.ptb)} />
        <Metric
          label="Book value"
          value={formatCurrency(snapshot.book_value_per_share)}
        />
        <Metric label="ROE" value={formatPercent(snapshot.roe)} />
        <Metric label="ROCE" value={formatPercent(snapshot.roce)} />
        <Metric label="Dividend yield" value={dividendYield} />
      </dl>
    </header>
  );
}
