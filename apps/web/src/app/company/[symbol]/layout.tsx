import type { Metadata } from "next";
import React from "react";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ symbol: string }>;
}): Promise<Metadata> {
  const { symbol } = await params;
  const clean = decodeURIComponent(symbol || "").toUpperCase();
  return {
    title: `${clean} Share Price, Financials, Peers & Forensic Score | Indiscreener`,
    description: `Analyze ${clean} end-of-day price, 10-year XBRL quarterly & annual statements, DuPont ROE, shareholding pattern, and sector peer valuation on Indiscreener.`,
    openGraph: {
      title: `${clean} Equity Research & Financials | Indiscreener`,
      description: `EOD price chart, composite score, peer comparison, and statutory filings for ${clean}.`,
    },
  };
}

export default function CompanyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
