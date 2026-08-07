/**
 * Next.js's instrumentation hook -- the one entry point the framework
 * calls once per runtime (nodejs vs edge), before that runtime starts
 * handling any requests. Loads the matching Sentry config file instead
 * of duplicating Sentry.init() logic here, and forwards server-side
 * request errors (thrown in a Server Component, Route Handler, etc.) to
 * Sentry -- the browser half is instrumentation-client.ts, loaded
 * automatically by Next.js on its own, no wiring needed here.
 */
import * as Sentry from "@sentry/nextjs";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./sentry.server.config");
  }
  if (process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config");
  }
}

export const onRequestError = Sentry.captureRequestError;
