/**
 * Privacy-respecting product analytics via Umami (self-hosted).
 *
 * Umami was chosen over heavier alternatives (GA4, Mixpanel, PostHog)
 * because it's privacy-first by default — no cookies, no personal data
 * collection, GDPR/DPDP-compliant out of the box, consistent with the
 * DPDP Act consent posture built in Prompt 2.
 *
 * The tracking script is loaded via <UmamiScript /> in the root layout.
 * This module provides typed event helpers so the rest of the codebase
 * doesn't need to know about Umami's global API shape.
 *
 * All events are fire-and-forget; analytics failures never affect UX.
 */

// Umami injects `window.umami` when the tracking script loads.
// This type matches the subset of its API we actually use.
declare global {
  interface Window {
    umami?: {
      track: (event: string, data?: Record<string, string | number>) => void;
    };
  }
}

/**
 * Fire a custom analytics event. No-ops silently if Umami isn't loaded
 * (e.g. ad-blocker, script not configured yet, SSR).
 */
function track(event: string, data?: Record<string, string | number>): void {
  try {
    window.umami?.track(event, data);
  } catch {
    // Analytics must never break the app.
  }
}

// ── Typed event helpers ──────────────────────────────────────────────
// Each one names exactly what happened + the minimum useful context.
// No PII, no financial amounts, no portfolio values — only feature-usage
// signals for measuring retention feature adoption.

/** User ran a screen (fundamental or technical). */
export function trackScreenRun(params: {
  type: "fundamental" | "technical";
  ruleCount: number;
}): void {
  track("screen_run", { type: params.type, rule_count: params.ruleCount });
}

/** User added a stock to their watchlist. */
export function trackWatchlistAdd(symbol: string): void {
  track("watchlist_add", { symbol });
}

/** User removed a stock from their watchlist. */
export function trackWatchlistRemove(symbol: string): void {
  track("watchlist_remove", { symbol });
}

/** User added a holding to their portfolio. */
export function trackPortfolioAdd(symbol: string): void {
  track("portfolio_add", { symbol });
}

/** User viewed a Learn article. */
export function trackLearnView(slug: string): void {
  track("learn_view", { slug });
}

/** User searched the glossary. */
export function trackGlossarySearch(query: string): void {
  track("glossary_search", { query: query.slice(0, 50) });
}

/** User opened a metric tooltip (MetricLabel popover). */
export function trackMetricTooltip(metric: string): void {
  track("metric_tooltip", { metric });
}

/** User created or triggered an alert. */
export function trackAlertCreate(params: {
  symbol: string;
  type: string;
}): void {
  track("alert_create", { symbol: params.symbol, alert_type: params.type });
}

/** User shared a screen via share link. */
export function trackScreenShare(): void {
  track("screen_share");
}

/** User exported screen results. */
export function trackScreenExport(format: string): void {
  track("screen_export", { format });
}

/** User viewed a stock detail page. */
export function trackStockView(symbol: string): void {
  track("stock_view", { symbol });
}

/** User added a peer comparison stock. */
export function trackCompareAdd(symbol: string): void {
  track("compare_add", { symbol });
}

/** User saw or interacted with a Pro upgrade prompt / gate. */
export function trackProGateImpression(params: { feature: string; action?: "view" | "upgrade_click" | "dismiss" }): void {
  track("pro_gate_impression", { feature: params.feature, action: params.action || "view" });
}

/** User launched a specific analytical tool (DCF, DuPont, Backtest, etc.). */
export function trackFeatureUsed(featureName: string): void {
  track("feature_used", { feature: featureName });
}

