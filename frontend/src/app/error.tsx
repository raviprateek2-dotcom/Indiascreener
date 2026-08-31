"use client";

/**
 * Global error boundary — BUILD_PLAN_V2 Prompt 19's "degraded states
 * over error pages."
 *
 * Before this, an unhandled server-component fetch failure anywhere in
 * the app fell through to Next.js's own generic error screen — no
 * branding, no explanation, no way back except the browser's own
 * reload. This names what happened plainly (a page couldn't load, not
 * "something went wrong") and gives a real way forward: retry via
 * Next's own `reset()`, or go home.
 *
 * Deliberately doesn't log or display `error.message` to the visitor —
 * a raw exception message can leak implementation detail, and this
 * boundary can't know whether the app was in a state where WebVitals/
 * Sentry (already wired at the root) already captured it for us.
 */

import Link from "next/link";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 px-6 py-20 text-center">
      <h1 className="font-display text-section-heading text-text-primary">
        This page couldn&apos;t load
      </h1>
      <p className="text-body text-text-secondary">
        Something went wrong fetching this page&apos;s data. The rest of the
        site is unaffected; please try again, or head back home.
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
          href="/"
          className="rounded-md border border-border px-4 py-2 text-body text-text-primary transition-colors hover:bg-elevated"
        >
          Go home
        </Link>
      </div>
    </main>
  );
}
