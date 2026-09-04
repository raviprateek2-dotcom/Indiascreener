import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Disclaimer } from "@/components/Disclaimer";
import { fetchSuperInvestorDetail } from "@/lib/api";
import { formatPercent } from "@/lib/format";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const data = await fetchSuperInvestorDetail(slug);
  if (!data?.investor) {
    return { title: "Super-Investor Portfolio Not Found" };
  }

  const inv = data.investor;
  return {
    title: `${inv.name} Portfolio & Stock Holdings`,
    description: `Track ${inv.name}'s latest public stock holdings, ₹${inv.total_net_worth_cr.toLocaleString()} Cr net worth, sector allocation, and quarterly stake changes.`,
  };
}

const SECTOR_SERIES_TOKENS = [
  "var(--color-series-1)",
  "var(--color-series-2)",
  "var(--color-series-3)",
  "var(--color-series-4)",
  "var(--color-accent)",
  "var(--color-gain)",
  "var(--color-warning)",
] as const;

function SectorDonutChart({ sectors }: { sectors: { sector: string; percentage: number }[] }) {
  const radius = 40;
  const circumference = 2 * Math.PI * radius; // ~251.327

  const slices = sectors.reduce<
    {
      sec: { sector: string; percentage: number };
      strokeDash: number;
      offset: number;
      color: string;
      runningTotal: number;
    }[]
  >((acc, sec, idx) => {
    const priorTotal = acc.length > 0 ? acc[acc.length - 1].runningTotal : 0;
    const strokeDash = (sec.percentage / 100) * circumference;
    acc.push({
      sec,
      strokeDash,
      offset: -priorTotal,
      color: SECTOR_SERIES_TOKENS[idx % SECTOR_SERIES_TOKENS.length],
      runningTotal: priorTotal + strokeDash,
    });
    return acc;
  }, []);

  const topSector = sectors[0];

  return (
    <div className="flex flex-col md:flex-row items-center gap-6 p-4 rounded-xl border border-border/80 bg-surface-muted/20 select-none">
      <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="12"
            className="text-surface-muted"
          />
          {slices.map((slice) => (
            <circle
              key={slice.sec.sector}
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke={slice.color}
              strokeWidth="12"
              strokeDasharray={`${slice.strokeDash} ${circumference}`}
              strokeDashoffset={slice.offset}
              strokeLinecap="butt"
              className="transition-all duration-500"
            />
          ))}
        </svg>
        <div className="absolute flex flex-col items-center justify-center text-center p-2 pointer-events-none">
          <span className="font-mono text-xs font-bold text-text-primary leading-none">
            {topSector ? `${Math.round(topSector.percentage)}%` : "100%"}
          </span>
          <span className="text-[9px] text-text-secondary truncate max-w-[64px] mt-0.5">
            {topSector ? topSector.sector : "All"}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2.5 w-full text-xs">
        {slices.map((slice) => (
          <div key={slice.sec.sector} className="flex items-center gap-2 p-1.5 rounded-md bg-surface border border-border/60">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: slice.color }}
            />
            <span className="text-text-secondary truncate text-[11px]">
              {slice.sec.sector}
            </span>
            <span className="font-mono font-bold text-text-primary ml-auto text-[11px]">
              {formatPercent(slice.sec.percentage)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default async function SuperInvestorDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const data = await fetchSuperInvestorDetail(slug);

  if (!data?.investor) {
    notFound();
  }

  const inv = data.investor;
  const holdings = inv.holdings || [];
  const sectors = inv.top_sectors || [];

  return (
    <main id="main-content" className="mx-auto flex max-w-7xl flex-col gap-8 px-6 py-10 lg:px-8 lg:py-14">
      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-semibold text-text-secondary">
        <Link href="/market" className="hover:text-text-primary transition-colors">
          Market Intelligence
        </Link>
        <span>/</span>
        <span className="text-text-primary">{inv.name}</span>
      </nav>

      {/* Investor Profile Header Card */}
      <header className="rounded-2xl border border-border bg-surface p-6 lg:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-sm">
        <div className="flex items-start gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-accent text-xl font-black text-accent-contrast shadow-md">
            {inv.name.split(" ").map((n) => n[0]).slice(0, 2).join("")}
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-display text-section-heading text-text-primary">
                {inv.name}
              </h1>
              <span className="rounded-full border border-accent/30 bg-accent/10 px-3 py-0.5 text-xs font-bold text-accent">
                Marquee Ace Investor
              </span>
            </div>
            <p className="text-xs font-medium text-text-secondary">
              Style: <span className="font-semibold text-text-primary">{inv.investing_style}</span>
            </p>
            <p className="text-sm text-text-secondary max-w-3xl leading-relaxed mt-1">
              {inv.bio}
            </p>
          </div>
        </div>

        {/* Aggregate Stats */}
        <div className="flex flex-wrap md:flex-col items-start md:items-end justify-between gap-4 border-t border-border/60 pt-4 md:border-t-0 md:pt-0">
          <div className="flex flex-col md:items-end">
            <span className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
              Disclosed Public Net Worth
            </span>
            <span className="font-mono text-2xl font-black text-text-primary">
              ₹{inv.total_net_worth_cr.toLocaleString("en-IN")} Cr
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-lg bg-surface-muted border border-border px-3 py-1 text-xs font-semibold text-text-secondary">
              {inv.holdings_count} High-Conviction Holdings
            </span>
          </div>
        </div>
      </header>

      {/* Sector Allocation Breakdown */}
      {sectors.length > 0 && (
        <section aria-labelledby="sector-allocation-heading" className="rounded-xl border border-border bg-surface p-6 flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <h2 id="sector-allocation-heading" className="font-display text-card-heading text-text-primary">
              Sector Weightings &amp; Portfolio Concentration
            </h2>
            <span className="text-xs font-semibold text-text-secondary font-mono">
              {sectors.length} Key Sectors
            </span>
          </div>

          {/* Visual SVG Sector Donut Chart */}
          <SectorDonutChart sectors={sectors} />

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            {sectors.map((sec) => (
              <div
                key={sec.sector}
                className="rounded-lg border border-border bg-surface-muted/60 p-4 flex flex-col justify-between gap-2"
              >
                <span className="text-xs font-medium text-text-secondary line-clamp-1">
                  {sec.sector}
                </span>
                <div className="flex items-baseline justify-between">
                  <span className="font-mono text-lg font-bold text-text-primary">
                    {formatPercent(sec.percentage)}
                  </span>
                  <div className="h-1.5 w-16 rounded-full bg-border overflow-hidden">
                    <div
                      className="h-full bg-accent transition-all"
                      style={{ width: `${Math.min(sec.percentage, 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Full Holdings Table */}
      <section aria-labelledby="holdings-table-heading" className="rounded-xl border border-border bg-surface p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/60 pb-4">
          <div>
            <h2 id="holdings-table-heading" className="font-display text-card-heading text-text-primary">
              Public Shareholding Portfolio (&gt;1% Stake Disclosures)
            </h2>
            <p className="text-xs text-text-secondary mt-0.5">
              Regulatory filings aggregated per SEBI shareholding pattern reporting norms
            </p>
          </div>
          <span className="text-xs font-semibold text-text-secondary">
            Showing {holdings.length} stocks
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-table-cell">
            <thead>
              <tr className="border-b border-border text-label uppercase text-text-secondary">
                <th className="py-3 px-4 font-semibold">Company / Symbol</th>
                <th className="py-3 px-4 font-semibold">Sector</th>
                <th className="py-3 px-4 font-semibold text-right">Holding Stake (%)</th>
                <th className="py-3 px-4 font-semibold text-right">Holding Value (₹ Cr)</th>
                <th className="py-3 px-4 font-semibold text-center">Quarterly Action</th>
                <th className="py-3 px-4 font-semibold text-right">Filing Date</th>
              </tr>
            </thead>
            <tbody>
              {holdings.map((h) => {
                const isIncreased = h.change_qtr === "INCREASED" || h.change_qtr === "NEW";
                const isDecreased = h.change_qtr === "DECREASED";

                return (
                  <tr
                    key={h.symbol}
                    className="border-b border-border/40 hover:bg-surface-muted/50 transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <Link
                        href={`/stocks/${encodeURIComponent(h.symbol.toLowerCase())}`}
                        className="group flex flex-col"
                      >
                        <span className="font-bold text-text-primary group-hover:text-accent transition-colors">
                          {h.company_name}
                        </span>
                        <span className="font-mono text-[11px] text-text-secondary">
                          {h.symbol}
                        </span>
                      </Link>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-text-secondary">
                      {h.sector}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-text-primary">
                      {formatPercent(h.stake_pct)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold text-text-primary">
                      ₹{h.holding_value_cr.toLocaleString("en-IN")} Cr
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          isIncreased
                            ? "bg-gain/15 text-gain border border-gain/20"
                            : isDecreased
                              ? "bg-loss/15 text-loss border border-loss/20"
                              : "bg-surface-muted text-text-secondary border border-border"
                        }`}
                      >
                        {h.change_qtr}
                        {h.change_pct !== 0 && (
                          <span className="font-mono text-[10px]">
                            ({h.change_pct > 0 ? `+${h.change_pct}%` : `${h.change_pct}%`})
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs text-text-secondary">
                      {h.date}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {data.data_disclaimer && (
        <div className="rounded-lg border border-accent/30 bg-accent/5 px-5 py-3 text-xs text-text-secondary leading-relaxed">
          <span className="font-semibold text-accent">Data Notice:</span>{" "}
          {data.data_disclaimer}
        </div>
      )}
      <Disclaimer text={data.disclaimer} />
    </main>
  );
}
