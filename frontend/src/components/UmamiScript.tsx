/**
 * Loads the Umami analytics tracking script.
 *
 * Renders nothing if NEXT_PUBLIC_UMAMI_URL or NEXT_PUBLIC_UMAMI_SITE_ID
 * aren't set — analytics is opt-in, not a hard dependency. This means
 * dev environments and CI don't need these env vars at all.
 *
 * The script tag uses Next.js's `<Script strategy="afterInteractive">`
 * so it doesn't block initial page render or hydration.
 *
 * data-auto-track="true" tells Umami to automatically track page views.
 * Custom events go through the helpers in lib/analytics.ts.
 */

import Script from "next/script";

const UMAMI_URL = process.env.NEXT_PUBLIC_UMAMI_URL;
const SITE_ID = process.env.NEXT_PUBLIC_UMAMI_SITE_ID;

export function UmamiScript() {
  if (!UMAMI_URL || !SITE_ID) return null;

  return (
    <Script
      src={`${UMAMI_URL}/script.js`}
      data-website-id={SITE_ID}
      data-auto-track="true"
      strategy="afterInteractive"
    />
  );
}
