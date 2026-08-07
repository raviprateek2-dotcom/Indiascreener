/**
 * Sentry Node-runtime init (server components, route handlers, the
 * /api/backend proxy) -- loaded by instrumentation.ts's register(), not
 * imported directly anywhere. See instrumentation-client.ts for the
 * browser half; same no-op-when-unset, DPDP-conscious reasoning applies
 * here, this file just duplicates none of that comment.
 */
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 0,
  sendDefaultPii: false,
});
