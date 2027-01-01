import type { Metadata } from "next";
import React from "react";
import { StructuredData } from "@/components/StructuredData";

function companyRoute(symbol: string) {
  // Next route params are already decoded; encode exactly once for a self-canonical URL.
  const clean = symbol.trim().toUpperCase();
  return { clean, path: "/company/" + encodeURIComponent(clean) };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ symbol: string }>;
}): Promise<Metadata> {
  const { clean, path } = companyRoute((await params).symbol);
  return {
    title: clean + " Share Price, Financials, Peers & Forensic Score",
    description:
      "Explore " +
      clean +
      " end-of-day market observations, available filings, ratios, shareholding and peer data with source information.",
    alternates: { canonical: path },
    openGraph: {
      title: clean + " Equity Research & Financials | Indiscreener",
      description:
        "Available market observations, peer comparisons and filings for " +
        clean +
        ".",
    },
  };
}

export default async function CompanyLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ symbol: string }>;
}) {
  const { clean, path } = companyRoute((await params).symbol);
  return (
    <>
      <StructuredData path={path} name={clean + " Equity Research"} />
      {children}
    </>
  );
}
