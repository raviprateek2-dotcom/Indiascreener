/**
 * Structured data for the homepage — split out from page.tsx as a plain,
 * synchronous module so it can be unit-tested directly. page.tsx composes
 * async Suspense-wrapped server sections (MarketRegimeSection etc.) that
 * can't be rendered by React Testing Library outside the Next.js RSC
 * runtime, so this keeps the one genuinely testable piece (real, non-
 * fabricated fields only) independent of that.
 */

export function getHomeJsonLd() {
  const organizationLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "IndiScreener",
    url: "https://indiscreener.com",
    description:
      "Fundamental and technical stock screening, financial statements, and valuation analytics for 1,000 Indian listed companies.",
  };

  const webAppLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "IndiScreener",
    url: "https://indiscreener.com",
    applicationCategory: "FinanceApplication",
    operatingSystem: "Web",
  };

  return { organizationLd, webAppLd };
}
