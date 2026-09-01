import type { Metadata } from "next";
import { WeeklyMarketPrepDigest } from "@/components/WeeklyMarketPrepDigest";

export const metadata: Metadata = {
  title: "Sunday Market Prep Digest — Weekly Market Intelligence & Watchlists | TheScreener.in",
  description:
    "Comprehensive weekly market preparation digest for Indian equities: Nifty macro regime, momentum breakouts, pullback compounders, upcoming earnings calendar, and SEBI insider trades.",
  alternates: {
    canonical: "https://www.thescreener.in/digest/weekly-prep",
  },
  openGraph: {
    title: "Sunday Market Prep Digest | TheScreener.in",
    description:
      "Actionable weekly market intelligence, earnings calendar, and algorithmic watchlists for active Indian investors.",
    url: "https://www.thescreener.in/digest/weekly-prep",
    type: "website",
  },
};

export default function WeeklyPrepPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FinancialProduct",
    name: "TheScreener Sunday Market Prep Digest",
    description: "Weekly algorithmic market preparation intelligence and quantitative watchlists for Indian stock markets.",
    provider: {
      "@type": "Organization",
      name: "TheScreener.in",
      url: "https://www.thescreener.in",
    },
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "INR",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
        <WeeklyMarketPrepDigest />
      </main>
    </>
  );
}
