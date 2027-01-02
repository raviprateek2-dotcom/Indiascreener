// Both web aliases are verified on the Indiscreener web Vercel project.
// Keep the existing sitemap's public origin as the canonical default.
const DEFAULT_ORIGIN = "https://indiscreener.vercel.app";

export function siteOrigin(
  configured = process.env.NEXT_PUBLIC_SITE_URL,
): string {
  if (!configured?.trim()) return DEFAULT_ORIGIN;
  const url = new URL(configured);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    throw new Error("NEXT_PUBLIC_SITE_URL must be a public HTTPS origin");
  }
  return url.origin;
}

export function canonicalUrl(path: string): string {
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\"))
    throw new Error("Canonical path must be root-relative");
  return new URL(path, siteOrigin()).href;
}

export function pageStructuredData(
  path: string,
  name: string,
  kind: "WebSite" | "WebPage" | "CollectionPage" = "WebPage",
) {
  return {
    "@context": "https://schema.org",
    "@type": kind,
    name,
    url: canonicalUrl(path),
    ...(kind === "WebSite"
      ? {}
      : {
          isPartOf: {
            "@type": "WebSite",
            name: "Indiscreener",
            url: canonicalUrl("/"),
          },
        }),
  };
}

export function safeStructuredData(data: object): string {
  // Prevent user-controlled route text from closing the script element.
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
