import type { Metadata } from "next";
import Link from "next/link";
import { FundOverlapXRay } from "@/components/ClientDynamicComponents";
import { Disclaimer } from "@/components/Disclaimer";

export const metadata: Metadata = {
  title: "Mutual Fund Portfolio Overlap X-Ray | TheScreener",
  description:
    "Analyze mutual fund portfolio overlap %, common stock holdings, and market cap tier allocation drift across major Indian AMCs.",
};

export default function FundOverlapPage() {
  return (
    <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-6">
      <div className="flex items-center gap-2 text-xs text-text-secondary">
        <Link href="/funds" className="hover:text-text-primary hover:underline">
          Mutual Funds
        </Link>
        <span>/</span>
        <span className="text-text-primary font-semibold">Portfolio Overlap X-Ray</span>
      </div>

      <FundOverlapXRay />

      <Disclaimer />
    </main>
  );
}
