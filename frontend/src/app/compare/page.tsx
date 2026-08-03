/**
 * Custom Compare — BUILD_PLAN.md Prompt 5.
 *
 * Server-rendered and driven entirely by the `symbols` query parameter,
 * which makes every comparison a shareable URL with no client state to
 * reconstruct — the same property that makes the screener's share links
 * work.
 *
 * Invalid input (wrong symbol count) renders an explanation rather than
 * a 404 or an error page: it's user-correctable, and telling someone
 * what's wrong is more useful than telling them nothing exists.
 */

import type { Metadata } from "next";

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
    "Compare fundamentals for 2-4 Nifty 100 companies side by side. Informational only — not investment advice.",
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
    <main className="mx-auto max-w-6xl px-6 py-10 lg:px-8 lg:py-14">
      <h1 className="font-display text-section-heading text-text-primary">
        Compare companies
      </h1>

      <div className="pt-6">
        {symbols.length === 0 ? (
          <Explanation>
            Add a <code>symbols</code> parameter to compare companies — for
            example <code>?symbols=TCS,INFY,WIPRO</code>. Between{" "}
            {MIN_COMPARE_SYMBOLS} and {MAX_COMPARE_SYMBOLS} symbols.
          </Explanation>
        ) : outOfRange ? (
          <Explanation>
            Comparison needs between {MIN_COMPARE_SYMBOLS} and{" "}
            {MAX_COMPARE_SYMBOLS} distinct symbols — {symbols.length} were
            given.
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
