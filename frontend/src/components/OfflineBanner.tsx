"use client";

/**
 * Offline banner — BUILD_PLAN_V2 Prompt 19's "degraded states over
 * error pages."
 *
 * A real network-state banner, not a guess: `navigator.onLine` plus
 * the `online`/`offline` window events, the same signal the browser
 * itself uses to decide whether to show its own "no internet" page.
 * This app already registers a service worker (ServiceWorkerRegistration,
 * an earlier prompt) so previously-visited pages can still render while
 * offline — this banner is what tells a visitor *why* the data on
 * screen might be old, rather than leaving them to guess.
 *
 * `useSyncExternalStore` (not useState+useEffect) for the same reason
 * ThemeProvider's system-preference read uses it: it's the correct
 * primitive for a value that lives outside React and can change from
 * a browser event at any time, and it degrades to a stable server
 * snapshot (`true`, i.e. "assume online") so this never causes a
 * hydration mismatch.
 */

import { useSyncExternalStore } from "react";

function subscribe(callback: () => void): () => void {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getSnapshot(): boolean {
  return navigator.onLine;
}

// The server has no network state of its own; assuming online avoids
// ever flashing an offline banner during SSR/hydration for a visitor
// who is, in fact, online -- corrected to the real value on mount.
function getServerSnapshot(): boolean {
  return true;
}

export function OfflineBanner() {
  const online = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  if (online) return null;

  return (
    <div
      role="alert"
      className="fixed top-20 right-4 sm:top-20 sm:right-6 z-50 max-w-md rounded-xl border border-loss/40 bg-surface/95 backdrop-blur-md shadow-2xl px-4 py-2.5 text-xs text-text-primary flex items-center gap-2.5 animate-fade-in"
    >
      <span className="h-2 w-2 rounded-full bg-loss animate-pulse shrink-0" />
      <span>
        You&apos;re offline. Showing the last data this device loaded — it
        won&apos;t update until your connection comes back.
      </span>
    </div>
  );
}
