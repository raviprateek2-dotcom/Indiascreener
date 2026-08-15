"use client";

/**
 * Company page error boundary — BUILD_PLAN_V2 Prompt 19's "partial
 * stock pages naming unavailable sections rather than rendering
 * blank."
 *
 * A real architectural limit, stated rather than papered over: this
 * page's data comes from one combined `GET /companies/{symbol}` call
 * (company_detail.py::build_company_detail), not N independent
 * per-section requests, so a genuine fetch failure here can't degrade
 * to "some sections missing" the way an individual section already
 * does when its own data is absent (DuPontBreakdown, PeerComparison,
 * etc. each already render a real empty-state for a *present* response
 * with a *null* section — this boundary only catches the case where
 * the whole request itself failed). Splitting the fetch into
 * independent calls to get true partial rendering is real, larger
 * scope, not "polish, descope freely" work — this boundary is the
 * honest version of that within this prompt's own kill criterion.
 */

import Link from "next/link";
import { useParams } from "next/navigation";

export default function CompanyError({ reset }: { error: Error; reset: () => void }) {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug;
  const symbol = slug?.split("-")[0]?.toUpperCase();

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 px-6 py-20 text-center">
      <h1 className="font-display text-section-heading text-text-primary">
        {symbol ? `${symbol}'s page couldn't load` : "This page couldn't load"}
      </h1>
      <p className="text-body text-text-secondary">
        We couldn&apos;t fetch this company&apos;s data right now. Other
        companies and the rest of the site are unaffected.
      </p>
      <div className="flex justify-center gap-3 pt-2">
        <button
          type="button"
          onClick={reset}
          className="rounded-md bg-accent px-4 py-2 text-body font-medium text-[color:theme(colors.base)] transition-opacity hover:opacity-90"
        >
          Try again
        </button>
        <Link
          href="/screener"
          className="rounded-md border border-border px-4 py-2 text-body text-text-primary transition-colors hover:bg-elevated"
        >
          Go to the screener
        </Link>
      </div>
    </main>
  );
}
