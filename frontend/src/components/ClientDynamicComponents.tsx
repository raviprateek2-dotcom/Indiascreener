"use client";

import dynamic from "next/dynamic";

import { BrandLoader } from "./BrandLoader";

// Compact branded fallback for the heavy below-the-fold widgets while their
// chunk loads — the logo mark + spinner, no saying (several can be on one
// page, so a repeated quote would be noise).
const WidgetLoading = () => <BrandLoader saying={false} size={30} className="py-10" />;

export const PriceChart = dynamic(
  () => import("@/components/PriceChart").then((mod) => mod.PriceChart),
  { ssr: false, loading: WidgetLoading }
);

export const FinancialsTable = dynamic(
  () => import("@/components/FinancialsTable").then((mod) => mod.FinancialsTable),
  { ssr: false, loading: WidgetLoading }
);

export const DuPontBreakdown = dynamic(
  () => import("@/components/DuPontBreakdown").then((mod) => mod.DuPontBreakdown),
  { ssr: false, loading: WidgetLoading }
);

export const ShareholdingTrend = dynamic(
  () => import("@/components/ShareholdingTrend").then((mod) => mod.ShareholdingTrend),
  { ssr: false, loading: WidgetLoading }
);

export const ValuationHistory = dynamic(
  () => import("@/components/ValuationHistory").then((mod) => mod.ValuationHistory),
  { ssr: false, loading: WidgetLoading }
);

export const ScreenerLiveDemo = dynamic(
  () => import("@/components/ScreenerLiveDemo").then((mod) => mod.ScreenerLiveDemo),
  { ssr: false }
);

export const LiveStockCaseStudy = dynamic(
  () => import("@/components/learn/LiveStockCaseStudy").then((mod) => mod.LiveStockCaseStudy),
  { ssr: false }
);
