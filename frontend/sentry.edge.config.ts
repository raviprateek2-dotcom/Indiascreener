/**
 * Sentry edge-runtime init. This project has no middleware.ts or edge
 * route handlers yet, so this file is currently inert -- it exists
 * because Next.js's instrumentation.ts convention expects it, and
 * writing it now means edge code added later is covered automatically
 * rather than needing this remembered as a follow-up.
 */
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 0,
  sendDefaultPii: false,
});
