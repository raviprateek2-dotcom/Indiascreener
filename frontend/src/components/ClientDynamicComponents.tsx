"use client";

import dynamic from "next/dynamic";

export const PriceChart = dynamic(
  () => import("@/components/PriceChart").then((mod) => mod.PriceChart),
  { ssr: false }
);

export const FinancialsTable = dynamic(
  () => import("@/components/FinancialsTable").then((mod) => mod.FinancialsTable),
  { ssr: false }
);

export const DuPontBreakdown = dynamic(
  () => import("@/components/DuPontBreakdown").then((mod) => mod.DuPontBreakdown),
  { ssr: false }
);

export const ShareholdingTrend = dynamic(
  () => import("@/components/ShareholdingTrend").then((mod) => mod.ShareholdingTrend),
  { ssr: false }
);

export const ValuationHistory = dynamic(
  () => import("@/components/ValuationHistory").then((mod) => mod.ValuationHistory),
  { ssr: false }
);

export const ScreenerLiveDemo = dynamic(
  () => import("@/components/ScreenerLiveDemo").then((mod) => mod.ScreenerLiveDemo),
  { ssr: false }
);

export const LiveStockCaseStudy = dynamic(
  () => import("@/components/learn/LiveStockCaseStudy").then((mod) => mod.LiveStockCaseStudy),
  { ssr: false }
);
