/**
 * Custom Compare — BUILD_PLAN.md Prompt 5 + V2 Upgrade Phase 2.
 *
 * Server-rendered comparison table driven by the `symbols` query parameter.
 * Includes interactive CompareCompanyPicker to search and add/remove companies dynamically.
 */

import type { Metadata } from "next";

import { CompareCompanyPicker } from "@/components/CompareCompanyPicker";
import { CompareTable } from "@/components/CompareTable";
import { Disclaimer } from "@/components/Disclaimer";
import {
  MAX_COMPARE_SYMBOLS,
  MIN_COMPARE_SYMBOLS,
  fetchCustomCompare,
} from "@/lib/api";

type PageProps = {
  searchParams: Promise<{ symbols?: string }>;
};

export const metadata: Metadata = {
  title: "Compare companies · IndiScreener",
  description:
    "Compare fundamentals for 2-4 Nifty 250 companies side by side. Informational only — not investment advice.",
};

function parseSymbols(raw: string | undefined): string[] {
  if (!raw) return [];
  const parsed = raw
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  // Dedupe preserving order, mirroring the backend so the count check
  // here and there agree on what "distinct symbols" means.
  return [...new Set(parsed)];
}

function Explanation({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-md border border-border bg-surface px-4 py-6 text-body text-text-secondary">
      {children}
    </p>
  );
}

export default async function ComparePage({ searchParams }: PageProps) {
  const { symbols: raw } = await searchParams;
  const symbols = parseSymbols(raw);

  const outOfRange =
    symbols.length < MIN_COMPARE_SYMBOLS || symbols.length > MAX_COMPARE_SYMBOLS;
  const compare = outOfRange ? null : await fetchCustomCompare(symbols);

  return (
    <main id="main-content" className="mx-auto max-w-7xl px-6 py-10 lg:px-8 lg:py-14 flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-section-heading text-text-primary">
          Compare companies
        </h1>
        <p className="text-body text-text-secondary">
          Analyze business models, valuations, margin trends, and balance sheets side by side.
        </p>
      </div>

      <CompareCompanyPicker
        currentSymbols={symbols}
        minSymbols={MIN_COMPARE_SYMBOLS}
        maxSymbols={MAX_COMPARE_SYMBOLS}
      />

      <div>
        {symbols.length === 0 ? (
          <Explanation>
            Select 2 to 4 companies above or use a popular pair to compare their fundamentals side by side.
          </Explanation>
        ) : outOfRange ? (
          <Explanation>
            Comparison needs between {MIN_COMPARE_SYMBOLS} and{" "}
            {MAX_COMPARE_SYMBOLS} distinct symbols — {symbols.length} selected.
          </Explanation>
        ) : compare === null ? (
          <Explanation>
            That comparison request wasn&apos;t accepted. Check the symbols and
            try again.
          </Explanation>
        ) : (
          <CompareTable compare={compare} />
        )}
      </div>

      <Disclaimer />
    </main>
  );
}
