/**
 * Custom Compare Studio — Institutional Fundamental & Performance Analysis.
 *
 * Side-by-side comparison across financial forensics, valuation multiples,
 * margin trajectories, and rebased normalized price performance.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { Layers } from "lucide-react";

import { PageHeader } from "@/components/PageHeader";
import { CompareCompanyPicker } from "@/components/CompareCompanyPicker";
import { CompareTable } from "@/components/CompareTable";
import { CompareRebasedChart } from "@/components/CompareRebasedChart";
import { CompareRadarChart } from "@/components/CompareRadarChart";
import { CompareValuationSpread } from "@/components/CompareValuationSpread";
import { EmptyState } from "@/components/EmptyState";
import { Disclaimer } from "@/components/Disclaimer";
import {
  MAX_COMPARE_SYMBOLS,
  MIN_COMPARE_SYMBOLS,
  fetchCustomCompare,
  fetchRebasedCompare,
} from "@/lib/api";

type PageProps = {
  searchParams: Promise<{ symbols?: string; range?: string }>;
};

export const metadata: Metadata = {
  title: "Compare Companies Studio — TheScreener",
  description:
    "Compare fundamentals, valuation multiples, and normalized performance for 2 to 4 listed Indian companies side by side.",
};

function parseSymbols(raw: string | undefined): string[] {
  if (!raw) return [];
  const parsed = raw
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  return [...new Set(parsed)];
}

const PRESET_PAIRS = [
  { label: "IT Leaders", symbols: "TCS,INFY,WIPRO" },
  { label: "Top Private Banks", symbols: "HDFCBANK,ICICIBANK,KOTAKBANK" },
  { label: "Auto Majors", symbols: "TATAMOTORS,MARUTI,M&M" },
  { label: "FMCG Titans", symbols: "HINDUNILVR,ITC,NESTLEIND" },
];

export default async function ComparePage({ searchParams }: PageProps) {
  const { symbols: raw, range: rangeParam } = await searchParams;
  const symbols = parseSymbols(raw);
  const range = rangeParam || "1y";

  const outOfRange =
    symbols.length < MIN_COMPARE_SYMBOLS || symbols.length > MAX_COMPARE_SYMBOLS;

  const [compare, rebased] = outOfRange
    ? [null, null]
    : await Promise.all([
        fetchCustomCompare(symbols).catch(() => null),
        fetchRebasedCompare(symbols, range).catch(() => null),
      ]);

  return (
    <main id="main-content" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10 flex flex-col gap-6">
      <PageHeader
        title="Compare Companies Studio"
        subtitle="Analyze relative price outperformance, valuation multiples, margin trends, and balance sheets side by side."
        breadcrumbs={[{ label: "Compare" }]}
      />

      <CompareCompanyPicker
        currentSymbols={symbols}
        minSymbols={MIN_COMPARE_SYMBOLS}
        maxSymbols={MAX_COMPARE_SYMBOLS}
      />

      {rebased && rebased.timeline.length > 0 && (
        <CompareRebasedChart data={rebased} activeRange={range} />
      )}

      {compare && compare.results.length >= 2 && (
        <CompareRadarChart companies={compare.results} />
      )}

      {compare && compare.results.length >= 2 && (
        <CompareValuationSpread companies={compare.results} />
      )}

      <div>
        {symbols.length === 0 ? (
          <EmptyState
            heading="Select 2 to 4 Companies to Compare"
            body="Search for NSE/BSE tickers above or launch one of our curated sector comparison presets:"
            action={
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                {PRESET_PAIRS.map((pair) => (
                  <Link
                    key={pair.label}
                    href={`/compare?symbols=${encodeURIComponent(pair.symbols)}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-surface text-xs font-semibold text-text-primary hover:bg-elevated hover:border-accent/40 transition-colors press-scale"
                  >
                    <Layers className="w-3.5 h-3.5 text-accent" />
                    <span>{pair.label}</span>
                  </Link>
                ))}
              </div>
            }
          />
        ) : outOfRange ? (
          <EmptyState
            heading="Invalid Selection Range"
            body={`Please select between ${MIN_COMPARE_SYMBOLS} and ${MAX_COMPARE_SYMBOLS} companies to generate side-by-side fundamentals.`}
          />
        ) : compare && compare.results.length >= 2 ? (
          <CompareTable compare={compare} />
        ) : (
          <EmptyState
            heading="Comparison Data Unavailable"
            body="Unable to retrieve side-by-side fundamentals for the selected symbols. Please verify tickers or select another pair."
          />
        )}
      </div>

      <div className="mt-4">
        <Disclaimer />
      </div>
    </main>
  );
}
