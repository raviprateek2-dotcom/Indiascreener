import type { Metadata } from "next";
import { TechnicalScannersPanel } from "@/components/TechnicalScannersPanel";
import { Disclaimer } from "@/components/Disclaimer";

export const metadata: Metadata = {
  title: "Technical Scanners | Indiscreener",
  description:
    "Institutional technical scanners calculated against daily OHLCV and indicator snapshots across 1,000 Indian equities.",
};

export default function ScannersPage() {
  return (
    <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <TechnicalScannersPanel />
      <Disclaimer />
    </main>
  );
}
