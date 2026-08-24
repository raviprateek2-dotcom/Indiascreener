"use client";

/**
 * Brief, skippable, non-blocking onboarding — Welcoming guide with interactive quick start.
 */

import Link from "next/link";
import { useSyncExternalStore, useState, useEffect } from "react";
import { Card } from "./Card";
import { Badge } from "./Badge";

export const ONBOARDING_STORAGE_KEY = "indiscreener-onboarding-dismissed";

let sessionDismissed = false;

const listeners = new Set<() => void>();
function notifyListeners(): void {
  for (const listener of listeners) listener();
}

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
    <Card
      variant="default"
      padding="md"
      role="note"
      aria-label="Welcome to IndiScreener"
      className="mb-6 border-accent/40 bg-accent/5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
    >
      <div className="flex items-start gap-3 flex-1">
        <span aria-hidden="true" className="text-accent text-lg leading-none mt-0.5">
          ✦
        </span>
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="font-bold text-sm text-text-primary">
              Welcome to IndiScreener
            </span>
            <Badge variant="accent" size="sm">
              Quick Guide
            </Badge>
          </div>
          <p className="text-xs text-text-secondary leading-relaxed">
            IndiScreener screens 1,000 listed companies by fundamentals and
            technicals. New to a metric? Look for the{" "}
            <span aria-hidden="true" className="font-semibold text-text-primary">ⓘ</span> next to it, or visit{" "}
            <Link
              href="/learn"
              className="text-text-primary font-medium underline decoration-border underline-offset-4 transition-colors hover:decoration-accent"
            >
              Learn
            </Link>{" "}
            for plain-language definitions and interactive valuation simulators.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
        <Link
          href="/screener"
          className="px-3 py-1.5 rounded-md bg-accent text-accent-contrast text-xs font-bold shadow-xs hover:opacity-90 transition-opacity press-scale"
        >
          Try a Screen →
        </Link>
        <button
          type="button"
          onClick={dismiss}
          className="px-3 py-1.5 rounded-md border border-border text-xs text-text-secondary hover:text-text-primary hover:bg-elevated transition-colors press-scale"
        >
          Got it
        </button>
      </div>
    </Card>
  );
}
