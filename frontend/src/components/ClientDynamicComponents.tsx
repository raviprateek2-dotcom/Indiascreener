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

export const CompareRadarChart = dynamic(
  () => import("@/components/CompareRadarChart").then((mod) => mod.CompareRadarChart),
  { ssr: false, loading: WidgetLoading }
);

export const CompareRebasedChart = dynamic(
  () => import("@/components/CompareRebasedChart").then((mod) => mod.CompareRebasedChart),
  { ssr: false, loading: WidgetLoading }
);

export const CompareValuationSpread = dynamic(
  () => import("@/components/CompareValuationSpread").then((mod) => mod.CompareValuationSpread),
  { ssr: false, loading: WidgetLoading }
);

export const FactorBubbleMatrix = dynamic(
  () => import("@/components/FactorBubbleMatrix").then((mod) => mod.FactorBubbleMatrix),
  { ssr: false, loading: WidgetLoading }
);

export const DcfCalculator = dynamic(
  () => import("@/components/DcfCalculator").then((mod) => mod.DcfCalculator),
  { ssr: false, loading: WidgetLoading }
);

export const SectorRrgChart = dynamic(
  () => import("@/components/SectorRrgChart").then((mod) => mod.SectorRrgChart),
  { ssr: false, loading: WidgetLoading }
);

export const CommoditiesStudio = dynamic(
  () => import("@/components/CommoditiesStudio").then((mod) => mod.CommoditiesStudio),
  { ssr: false, loading: WidgetLoading }
);

export const TechnicalScannersPanel = dynamic(
  () => import("@/components/TechnicalScannersPanel").then((mod) => mod.TechnicalScannersPanel),
  { ssr: false, loading: WidgetLoading }
);

export const FundOverlapXRay = dynamic(
  () => import("@/components/FundOverlapXRay").then((mod) => mod.FundOverlapXRay),
  { ssr: false, loading: WidgetLoading }
);

export const FundCompareWidget = dynamic(
  () => import("@/components/FundCompareWidget").then((mod) => mod.FundCompareWidget),
  { ssr: false, loading: WidgetLoading }
);

export const PortfolioDoctorWidget = dynamic(
  () => import("@/components/PortfolioDoctorWidget").then((mod) => mod.PortfolioDoctorWidget),
  { ssr: false, loading: WidgetLoading }
);

export const TaxLossHarvestingWidget = dynamic(
  () => import("@/components/TaxLossHarvestingWidget").then((mod) => mod.TaxLossHarvestingWidget),
  { ssr: false, loading: WidgetLoading }
);

export const SipCalculator = dynamic(
  () => import("@/components/SipCalculator").then((mod) => mod.SipCalculator),
  { ssr: false, loading: WidgetLoading }
);
