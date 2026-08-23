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
 * Reads the dismissal via `useSyncExternalStore`, not `useState` + an
 * effect — the same fix `ThemeProvider`/`theme.ts` already made for the
 * identical "read localStorage without a setState-in-effect or a
 * hydration mismatch" problem; see theme.ts's own comment for why the
 * useState+effect version was rejected. `getServerSnapshot` always
 * reports dismissed, both on the server and the client's first
 * hydration render — a first-time visitor sees the banner pop in a
 * moment after hydration (unavoidable for client-only content), but a
 * returning visitor who already dismissed it can never see it flash
 * into view first, which is the one direction actually worth avoiding.
 */

import Link from "next/link";
import { useSyncExternalStore, useState, useEffect } from "react";

export const ONBOARDING_STORAGE_KEY = "indiscreener-onboarding-dismissed";

// Set on a successful or failed dismiss() alike, so a page view where
// localStorage writes are blocked still hides the banner for that view
// (matches the original try/catch's intent). Never written from the
// server -- only a real dismiss-button click sets it, which can only
// happen in a browser -- so this can't leak one visitor's dismissal
// into another's response the way a server-computed module value could.
let sessionDismissed = false;

const listeners = new Set<() => void>();
function notifyListeners(): void {
  for (const listener of listeners) listener();
}

// Same-tab subscribers -- the browser's own `storage` event fires only
// in *other* tabs, never the one that made the change (see theme.ts).
function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === ONBOARDING_STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot(): boolean {
  if (sessionDismissed) return true;
  try {
    return window.localStorage.getItem(ONBOARDING_STORAGE_KEY) === "1";
  } catch {
    // Storage blocked -- show it every visit rather than never. Of the
    // two failure directions, a banner someone can't permanently
    // dismiss costs less than onboarding that silently never appears.
    return false;
  }
}

function getServerSnapshot(): boolean {
  return true;
}

export function OnboardingBanner() {
  const dismissed = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMounted(true), []);

  function dismiss() {
    sessionDismissed = true;
    try {
      window.localStorage.setItem(ONBOARDING_STORAGE_KEY, "1");
    } catch {
      // sessionDismissed above still hides it for this page view.
    }
    notifyListeners();
  }

  if (!mounted || dismissed) return null;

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
        IndiScreener screens 1,000 listed companies by fundamentals and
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
