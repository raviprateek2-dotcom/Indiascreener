"use client";

/**
 * Brief, skippable, non-blocking onboarding — BUILD_PLAN.md Prompt 8
 * Slice D.
 *
 * Not a modal: no overlay, no focus trap, nothing prevents scrolling
 * past or interacting with the rest of the page while it's up. "Skippable"
 * means the dismiss button, not that it's the only way past it.
 *
 * Dismissal persists in localStorage, not a cookie or the backend. Per
 * docs/PROMPT8_PLAN.md: CLAUDE.md rule 6 bars *auth tokens* from
 * localStorage, not UI preferences — same category as the theme
 * preference in lib/theme.ts, which this component's storage handling
 * mirrors (try/catch around every read and write; storage can throw in
 * private browsing or with cookies blocked, and a first-visit banner is
 * not worth breaking a page over).
 *
 * Renders nothing until the localStorage check resolves on mount, rather
 * than flashing visible-then-hidden for a returning visitor — same
 * discriminated-status shape SiteHeader uses for session state.
 */

import Link from "next/link";
import { useEffect, useState } from "react";

export const ONBOARDING_STORAGE_KEY = "indiscreener-onboarding-dismissed";

type Status = "checking" | "visible" | "dismissed";

export function OnboardingBanner() {
  const [status, setStatus] = useState<Status>("checking");

  useEffect(() => {
    try {
      const dismissed = window.localStorage.getItem(ONBOARDING_STORAGE_KEY) === "1";
      setStatus(dismissed ? "dismissed" : "visible");
    } catch {
      // Storage blocked -- show it every visit rather than never. Of the
      // two failure directions, a banner someone can't permanently
      // dismiss costs less than onboarding that silently never appears.
      setStatus("visible");
    }
  }, []);

  function dismiss() {
    setStatus("dismissed");
    try {
      window.localStorage.setItem(ONBOARDING_STORAGE_KEY, "1");
    } catch {
      // Dismissal still works for this page view even if it can't
      // persist -- see the try/catch above.
    }
  }

  if (status !== "visible") return null;

  return (
    <div
      role="note"
      aria-label="Welcome to IndiScreener"
      className="mb-6 flex items-start gap-3 rounded-md border border-border bg-surface px-4 py-3 text-body"
    >
      <span aria-hidden="true" className="text-accent">
        ✦
      </span>
      <p className="flex-1 text-text-secondary">
        IndiScreener screens Nifty 100 companies by fundamentals and
        technicals. New to a metric? Look for the{" "}
        <span aria-hidden="true">ⓘ</span> next to it, or visit{" "}
        <Link
          href="/learn"
          className="text-text-primary underline decoration-border underline-offset-4 transition-colors hover:decoration-accent"
        >
          Learn
        </Link>{" "}
        for plain-language definitions.
      </p>
      <button
        type="button"
        onClick={dismiss}
        className="shrink-0 rounded px-2 py-1 text-label uppercase text-text-secondary transition-colors hover:text-text-primary"
      >
        Got it
      </button>
    </div>
  );
}
