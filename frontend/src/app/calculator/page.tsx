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

export const metadata: Metadata = {
  title: "SIP & lumpsum calculator · IndiScreener",
  description:
    "Project a SIP or lumpsum investment's growth at a rate you choose. An arithmetic projection, not a forecast — informational only, not investment advice.",
};

export default function CalculatorPage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-10 lg:px-8 lg:py-14">
      <SipCalculator />
    </main>
  );
}
