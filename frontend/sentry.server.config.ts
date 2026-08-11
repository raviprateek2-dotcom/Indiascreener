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
  // APP_ENV, not NODE_ENV -- this runs in the Node.js server runtime at
  // container start, not baked into the client bundle at build time, so
  // it can read a real per-environment value (docker-compose.staging.
  // yml sets APP_ENV=staging). NODE_ENV stays "production" for both
  // environments (see frontend/Dockerfile) since Next requires it for a
  // correct production build either way -- falling back to it here just
  // means an environment that never set APP_ENV still gets a sane tag.
  environment: process.env.APP_ENV ?? process.env.NODE_ENV,
  tracesSampleRate: 0,
  sendDefaultPii: false,
});
