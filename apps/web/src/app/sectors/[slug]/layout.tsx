import type { Metadata } from "next";
import React from "react";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const label = decodeURIComponent(slug || "")
    .split("-")
    .map((w) => (w === "and" ? "&" : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
  return {
    title: `${label} Sector Study, Median P/E & Top Stocks | Indiscreener`,
    description: `Explore ${label} market-cap share, outlier-filtered median P/E, P/B, ROE, and top listed Indian equity leaders.`,
    openGraph: {
      title: `${label} — Sector Valuation & Constituents | Indiscreener`,
      description: `Live sector medians and top constituents in ${label}.`,
    },
  };
}

export default function SectorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
