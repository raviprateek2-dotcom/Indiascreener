/**
 * Sentry browser-side init -- Prompt 9's error-monitoring slice (the one
 * piece of that prompt buildable and verifiable without a real server;
 * see PROJECT_STATUS.md's Prompt 9 session for why the rest waits).
 *
 * Next.js's own convention: a file named exactly `instrumentation-client.ts`
 * at the project root is loaded automatically before any client code
 * runs, no manual import needed anywhere else.
 *
 * No-ops with an empty DSN (NEXT_PUBLIC_SENTRY_DSN unset) -- Sentry's SDK
 * already treats a missing dsn as "don't send anything," so unlike the
 * backend's app/core/monitoring.py this doesn't need its own guard: there
 * is no "must not silently no-op in production" stake on the client side
 * the way there was for backend/app/services/email.py's actual sends.
 */
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NODE_ENV,
  // Errors only, no performance-tracing spans yet -- same conservative
  // default as the backend's sentry_traces_sample_rate=0.0
  // (backend/app/core/config.py); raising this is a call best made once
  // there's real production traffic to look at.
  tracesSampleRate: 0,
  // DPDP-conscious default, mirrored from the backend's send_default_pii
  // choice (backend/app/core/monitoring.py) -- off rather than an
  // oversight to fix later. No session replay either (not installed).
  sendDefaultPii: false,
});

// Next.js's own required hook for the SDK to record navigation spans --
// without this export, the SDK logs "ACTION REQUIRED" on every dev
// server start (confirmed for real: this was caught from the actual
// `next dev` log output, not the docs, after the first version of this
// file omitted it).
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
