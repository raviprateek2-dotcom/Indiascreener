/**
 * Schema.org JSON-LD Structured Data Generator
 *
 * Generates valid, Google-compliant structured data for rich SERP results:
 * - FinancialProduct: Rich stock price, P/E, market cap, and exchange badges.
 * - FAQPage: Interactive accordion rich snippets directly in Google SERP.
 * - BreadcrumbList: Structured navigation trails in search results.
 * - ItemList: Top ranked stock lists for public screener URLs.
 * - Dataset / Table: Tabular audited statements and historical valuation metrics.
 */

import type { CompanyDetail } from "@/lib/types";

export interface FaqItem {
  question: string;
  answer: string;
}

export interface BreadcrumbItem {
  name: string;
  url: string;
}

export interface ScreenStockItem {
  name: string;
  symbol: string;
  marketCapCr?: number | null;
  peRatio?: number | null;
  rocePct?: number | null;
  url: string;
}

/**
 * Generate Schema.org FinancialProduct schema for a listed equity
 */
export function buildFinancialProductSchema(
  company: CompanyDetail,
  canonicalUrl: string
) {
  const cmp = company.snapshot?.cmp;
  const pe = company.snapshot?.pe;
  const marketCap = company.snapshot?.market_cap;
  const roce = company.snapshot?.roce;
  const roe = company.snapshot?.roe;
  const high52 = company.snapshot_extras?.high_52wk;
  const low52 = company.snapshot_extras?.low_52wk;

  return {
    "@context": "https://schema.org",
    "@type": "FinancialProduct",
    name: `${company.name} (${company.symbol})`,
    tickerSymbol: company.symbol,
    description: `${company.name} (${company.symbol}) equity fundamentals, valuation multiples, and financial metrics on NSE & BSE.`,
    url: canonicalUrl,
    currency: "INR",
    provider: {
      "@type": "Organization",
      name: "TheScreener",
      url: "https://www.thescreener.in",
    },
    offers: cmp != null
      ? {
          "@type": "Offer",
          price: cmp,
          priceCurrency: "INR",
          availability: "https://schema.org/InStock",
        }
      : undefined,
    additionalProperty: [
      pe != null
        ? {
            "@type": "PropertyValue",
            name: "Price to Earnings (P/E)",
            value: pe.toFixed(2),
          }
        : null,
      marketCap != null
        ? {
            "@type": "PropertyValue",
            name: "Market Capitalization",
            value: `₹${(marketCap / 1e7).toLocaleString("en-IN")} Cr`,
          }
        : null,
      roce != null
        ? {
            "@type": "PropertyValue",
            name: "ROCE",
            value: `${roce.toFixed(1)}%`,
          }
        : null,
      roe != null
        ? {
            "@type": "PropertyValue",
            name: "ROE",
            value: `${roe.toFixed(1)}%`,
          }
        : null,
      high52 != null && low52 != null
        ? {
            "@type": "PropertyValue",
            name: "52-Week Range",
            value: `₹${low52} - ₹${high52}`,
          }
        : null,
    ].filter(Boolean),
  };
}

/**
 * Generate Schema.org FAQPage schema for question-and-answer rich snippets
 */
export function buildFaqPageSchema(faqs: FaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}

/**
 * Generate Schema.org BreadcrumbList schema
 */
export function buildBreadcrumbSchema(items: BreadcrumbItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

/**
 * Generate Schema.org ItemList schema for public screener pages
 */
export function buildScreenItemListSchema(
  screenName: string,
  description: string,
  stocks: ScreenStockItem[],
  canonicalUrl: string
) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: screenName,
    description,
    url: canonicalUrl,
    numberOfItems: stocks.length,
    itemListElement: stocks.map((stock, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: `${stock.name} (${stock.symbol})`,
      url: stock.url,
    })),
  };
}

/**
 * Safe script tag sanitizer for JSON-LD strings
 */
export function sanitizeJsonLd(schemaObj: Record<string, unknown>): string {
  return JSON.stringify(schemaObj).replace(/</g, "\\u003c");
}
