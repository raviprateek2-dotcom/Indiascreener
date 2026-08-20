/**
 * SIP & lumpsum calculator — BUILD_PLAN_V2 Prompt 19.
 *
 * A thin server-rendered shell around the interactive client component
 * (SipCalculator.tsx needs slider state), same split as every other
 * page here: metadata and layout stay server-rendered, only the
 * genuinely interactive part is a client island.
 */

import type { Metadata } from "next";

import { SipCalculator } from "@/components/SipCalculator";
import { DcfCalculator } from "@/components/DcfCalculator";

export const metadata: Metadata = {
  title: "Financial & Valuation Calculators",
  description:
    "Institutional financial tools: Step-Up SIP growth simulator, 2-Stage DCF intrinsic value, Reverse DCF implied growth rate, and Graham & Peter Lynch valuation models.",
};

export default function CalculatorPage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-10 lg:px-8 lg:py-14 flex flex-col gap-12">
      <SipCalculator />
      <DcfCalculator />
    </main>
  );
}

