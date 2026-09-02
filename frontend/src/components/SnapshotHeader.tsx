/**
 * Company detail page snapshot header — Institutional equity snapshot
 * Boxed Hero Card with dynamic company brand background theme, ambient glows,
 * live CMP, day change deltas, exchange badges, and customizable KeyMetricsHeader.
 */

import { CompanyLogo } from "./CompanyLogo";
import { Delta } from "./Delta";
import { Badge } from "./Badge";
import { KeyMetricsHeader } from "./KeyMetricsHeader";
import { formatCurrency, formatDate, formatPercent } from "@/lib/format";
import { getCompanyBrandTheme } from "@/lib/brand-colors";
import type { CompanyDetail } from "@/lib/types";

export function SnapshotHeader({ company }: { company: CompanyDetail }) {
  const { snapshot } = company;
  const brandTheme = getCompanyBrandTheme(company.symbol);

  // Sourced from the backend's classify_cap_tier (real NSE index
  // membership where available) — the same canonical value market
  // movers and the heatmap use, not recomputed here. See
  // backend/app/services/cap_tier.py.
  const capTierVariant: Record<string, "large-cap" | "mid-cap" | "small-cap"> = {
    "Large Cap": "large-cap",
    "Mid Cap": "mid-cap",
    "Small Cap": "small-cap",
  };
  const capTier = capTierVariant[snapshot.cap_tier]
    ? { label: snapshot.cap_tier, variant: capTierVariant[snapshot.cap_tier] }
    : null;

  return (
    <header
      className="relative overflow-hidden rounded-2xl border border-border/80 bg-surface/90 backdrop-blur-md p-5 sm:p-7 md:p-8 shadow-xl transition-all duration-300"
      style={{
        borderColor: `rgb(var(--color-border) / 0.8)`,
      }}
    >
      {/* Dynamic Top Brand Accent Line */}
      <div
        className="absolute inset-x-0 top-0 h-1 z-10 opacity-90 transition-opacity duration-500"
        style={{
          background: brandTheme.gradient,
        }}
        aria-hidden="true"
      />

      {/* Dynamic Ambient Background Glows */}
      <div
        className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full blur-3xl opacity-20 dark:opacity-25 animate-pulse transition-all duration-1000"
        style={{
          backgroundColor: brandTheme.primary,
          animationDuration: "8s",
        }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full blur-3xl opacity-10 dark:opacity-15 transition-all duration-1000"
        style={{
          backgroundColor: brandTheme.secondary,
        }}
        aria-hidden="true"
      />

      {/* Subtle Mesh Grid Pattern Overlay */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.025] dark:opacity-[0.04] bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:16px_16px]"
        aria-hidden="true"
      />

      {/* Inner Content Stack */}
      <div className="relative z-10 flex flex-col gap-6">
        {/* Row 1: Company Identity, Cap Tier & Exchange Badges */}
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5">
            <div
              className="relative shrink-0 rounded-xl p-0.5 shadow-md"
              style={{
                background: `linear-gradient(135deg, ${brandTheme.primary}40, transparent)`,
              }}
            >
              <CompanyLogo symbol={company.symbol} name={company.name} size={46} />
            </div>

            <div className="flex flex-wrap items-baseline gap-2">
              <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-text-primary tracking-tight">
                {company.name}
              </h1>
              <span className="font-mono text-sm sm:text-base font-semibold text-text-secondary px-2 py-0.5 rounded-md bg-elevated/60 border border-border/40">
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
            <p className="text-xs sm:text-sm text-text-secondary font-medium">
              <span>{company.sector}</span>
              {company.industry ? <span className="opacity-80"> · {company.industry}</span> : null}
              {company.listing_date ? (
                <span className="opacity-60 text-xs"> · Listed {formatDate(company.listing_date)}</span>
              ) : null}
            </p>
          )}
        </div>

        {/* Row 2: Live Price Strip & Quick Key Ratios */}
        <div className="flex flex-wrap items-baseline gap-x-5 gap-y-3 pt-1 border-t border-border/40">
          <div className="flex items-baseline gap-3">
            <span className="font-mono text-3xl sm:text-4xl lg:text-5xl font-bold text-text-primary tracking-tight tabular-nums">
              {formatCurrency(snapshot.cmp)}
            </span>

            {snapshot.day_change_abs !== null && snapshot.day_change_pct !== null ? (
              <span className="flex items-baseline gap-2 text-sm sm:text-base font-semibold">
                <Delta value={snapshot.day_change_abs} format="absolute" />
                <Delta value={snapshot.day_change_pct} format="percent" />
              </span>
            ) : (
              <span className="text-xs text-text-secondary">
                Day change unavailable
              </span>
            )}
          </div>

          {snapshot.as_of && (
            <span className="text-xs text-text-secondary ml-auto sm:ml-0 self-center">
              as of {formatDate(snapshot.as_of)}
            </span>
          )}

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-text-secondary sm:ml-auto">
            {snapshot.book_value_per_share !== null && (
              <span className="rounded-lg bg-elevated/70 backdrop-blur-xs px-2.5 py-1.5 border border-border/60 shadow-2xs">
                Book value{" "}
                <span className="font-mono font-semibold text-text-primary">
                  {formatCurrency(snapshot.book_value_per_share)}
                </span>
              </span>
            )}

            {snapshot.dividend_yield_available && (
              <span className="rounded-lg bg-elevated/70 backdrop-blur-xs px-2.5 py-1.5 border border-border/60 shadow-2xs">
                Div yield{" "}
                <span className="font-mono font-semibold text-text-primary">
                  {formatPercent(snapshot.dividend_yield)}
                </span>
              </span>
            )}
          </div>
        </div>

        {/* Row 3: Customizable Key Metrics Tile Header in Frosted Glass Panel */}
        <div className="rounded-xl bg-elevated/40 backdrop-blur-xs border border-border/60 p-4 sm:p-5 shadow-inner">
          <KeyMetricsHeader symbol={company.symbol} initialKeyMetrics={company.key_metrics} />
        </div>
      </div>
    </header>
  );
}
