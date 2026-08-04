import type { Metadata } from "next";
import { Suspense } from "react";

import { VerifyEmailPanel } from "@/components/VerifyEmailPanel";

export const metadata: Metadata = {
  title: "Verify your email · IndiScreener",
  robots: { index: false, follow: false },
};

export default function VerifyEmailPage() {
  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 px-6 py-14 lg:py-20">
      <h1 className="font-display text-section-heading text-text-primary">
        Verify your email
      </h1>
      {/* Required: the panel reads the token with useSearchParams. */}
      <Suspense
        fallback={<p className="text-body text-text-secondary">Checking your link…</p>}
      >
        <VerifyEmailPanel />
      </Suspense>
    </main>
  );
}
