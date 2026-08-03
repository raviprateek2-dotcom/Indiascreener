"use client";

/**
 * Root-level error boundary.
 *
 * Why this file exists: BUILD_PLAN Prompt 8 asks for real error states
 * for every content type, and a production app should never fall back to
 * Next's unstyled default error screen.
 *
 * It was originally added as an attempted fix for a `next build` failure
 * (`/_global-error` prerender, `TypeError: Cannot read properties of
 * null (reading 'useContext')` — vercel/next.js#84994, #86178, #85668).
 * **It did not fix that**, and the note is kept here so nobody re-tries
 * the same dead end: Next generates its internal `/_global-error` route
 * regardless of whether this file exists. The real cause of that failure
 * was running `next build` with `NODE_ENV=development` (i.e. exec'ing
 * into the *dev* container), which mixes React's dev and production
 * builds and leaves the hook dispatcher null. Production builds go
 * through docker-compose.yml / frontend/Dockerfile, which set
 * `NODE_ENV=production`.
 *
 * Constraints specific to this file, don't "clean these up":
 * - It must be a client component.
 * - It renders *instead of* the root layout, so it must supply its own
 *   `<html>`/`<body>` — the fonts and base classes applied in layout.tsx
 *   do not reach here.
 * - Styling is deliberately inline (token *values* hardcoded, matching
 *   tailwind.config.cjs) rather than Tailwind classes. This is the one
 *   screen that has to render correctly when something else is already
 *   broken, so it must not depend on the CSS pipeline it's reporting an
 *   error about. Keep these values in sync with the tokens by hand.
 * - Keep it dependency-free and hook-free beyond its props. The upstream
 *   bug is context-related; adding providers or hooks here reintroduces
 *   exactly the risk this file exists to avoid.
 */

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body style={{ backgroundColor: "#0B0E14", color: "#F0F1F3", margin: 0 }}>
        <main
          style={{
            minHeight: "100vh",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "1rem",
            padding: "2rem",
            fontFamily: "system-ui, sans-serif",
            textAlign: "center",
          }}
        >
          <h1 style={{ fontSize: "1.5rem", margin: 0 }}>Something went wrong</h1>
          <p style={{ color: "#9BA1AE", maxWidth: "38ch", margin: 0, lineHeight: 1.5 }}>
            An unexpected error stopped this page from loading. Your data is
            unaffected.
          </p>
          {error.digest ? (
            <p style={{ color: "#9BA1AE", fontSize: "0.75rem", margin: 0 }}>
              Reference: {error.digest}
            </p>
          ) : null}
          <button
            type="button"
            onClick={reset}
            style={{
              backgroundColor: "#F0B429",
              color: "#0B0E14",
              border: "none",
              borderRadius: "0.375rem",
              padding: "0.625rem 1.25rem",
              fontSize: "0.9375rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
