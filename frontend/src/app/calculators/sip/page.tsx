import type { Metadata } from "next";
import Link from "next/link";
import { SipCalculator } from "@/components/ClientDynamicComponents";

export const metadata: Metadata = {
  title: "Step-Up SIP & Wealth Compounder Calculator | TheScreener",
  description:
    "Simulate monthly SIPs, annual step-up compounding, retirement wealth goals, FY26 LTCG tax deductions, and inflation-discounted real wealth.",
};

export default function SipCalculatorPage() {
  return (
    <main className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-6">
      <div className="flex items-center gap-2 text-xs text-text-secondary">
        <Link href="/calculator" className="hover:text-text-primary hover:underline">
          Calculators
        </Link>
        <span>/</span>
        <span className="text-text-primary font-semibold">Step-Up SIP Wealth Compounder</span>
      </div>

      <SipCalculator />
    </main>
  );
}
