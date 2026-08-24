/**
 * Company detail page snapshot header — Institutional equity snapshot
 * with live CMP, day change deltas, exchange badges, cap tier, and customizable KeyMetricsHeader.
 */

import { CompanyLogo } from "./CompanyLogo";
import { Delta } from "./Delta";
import { Badge } from "./Badge";
import { KeyMetricsHeader } from "./KeyMetricsHeader";
import { formatCurrency, formatDate } from "@/lib/format";
import type { CompanyDetail } from "@/lib/types";

export function SnapshotHeader({ company }: { company: CompanyDetail }) {
  const { snapshot } = company;

  const marketCap = snapshot.market_cap;
  // Indian market cap tiers (SEBI standard thresholds in INR):
  // Large Cap: >= 20,000 Cr (~₹200B)
  // Mid Cap: 5,000 Cr to 20,000 Cr (~₹50B to ₹200B)
  // Small Cap: < 5,000 Cr (< ₹50B)
  const capTier =
    marketCap !== null && marketCap > 0
      ? marketCap >= 200_000_000_000
        ? { label: "Large Cap", variant: "large-cap" as const }
        : marketCap >= 50_000_000_000
          ? { label: "Mid Cap", variant: "mid-cap" as const }
          : { label: "Small Cap", variant: "small-cap" as const }
      : null;

  return (
    <header className="flex flex-col gap-5 border-b border-border pb-6">
      {/* Row 1: Company Identity, Cap Tier & Exchange Badges */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <CompanyLogo symbol={company.symbol} name={company.name} size={42} />
          <div className="flex flex-wrap items-baseline gap-2">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-text-primary">
              {company.name}
            </h1>
            <span className="font-mono text-sm text-text-secondary">
              {company.symbol}
            </span>
          </div>

          <div className="flex items-center gap-1.5 ml-auto sm:ml-0">
            {capTier && (
              <Badge variant={capTier.variant} size="sm">
                {capTier.label}
              </Badge>
            )}
            {company.exchange_nse && <Badge variant="nse" size="sm">NSE</Badge>}
            {company.exchange_bse && <Badge variant="bse" size="sm">BSE</Badge>}
          </div>
        </div>

        {company.sector && (
          <p className="text-xs sm:text-sm text-text-secondary">
            {company.sector}
            {company.industry ? ` · ${company.industry}` : null}
            {company.listing_date ? ` · Listed ${formatDate(company.listing_date)}` : null}
          </p>
        )}
      </div>

      {/* Row 2: Live Price Strip & Core Valuation Multiples */}
      <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2 pt-1">
        <span className="font-mono text-3xl sm:text-4xl font-bold text-text-primary tracking-tight">
          {formatCurrency(snapshot.cmp)}
        </span>

        {snapshot.day_change_abs !== null && snapshot.day_change_pct !== null ? (
          <span className="flex items-baseline gap-2 text-sm sm:text-base font-medium">
            <Delta value={snapshot.day_change_abs} format="absolute" />
            <Delta value={snapshot.day_change_pct} format="percent" />
          </span>
        ) : (
          <span className="text-xs text-text-secondary">
            Day change unavailable
          </span>
        )}

        {snapshot.as_of && (
          <span className="text-xs text-text-secondary ml-auto sm:ml-0">
            as of {formatDate(snapshot.as_of)}
          </span>
        )}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-secondary sm:ml-auto">
          {snapshot.book_value_per_share !== null && (
            <span className="rounded bg-elevated/40 px-2 py-1 border border-border/40">
              Book value{" "}
              <span className="font-mono font-medium text-text-primary">
                {formatCurrency(snapshot.book_value_per_share)}
              </span>
            </span>
          )}

          {snapshot.dividend_yield_available && (
            <span className="rounded bg-elevated/40 px-2 py-1 border border-border/40">
              Div yield{" "}
              <span className="font-mono font-medium text-text-primary">
                {snapshot.dividend_yield !== null
                  ? `${snapshot.dividend_yield.toFixed(2)}%`
                  : "0.00%"}
              </span>
            </span>
          )}
        </div>
      </div>

      {/* Row 3: Customizable Key Metrics Tile Header */}
      <KeyMetricsHeader symbol={company.symbol} initialKeyMetrics={company.key_metrics} />
    </header>
  );
}
