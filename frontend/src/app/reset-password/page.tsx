import type { Metadata } from "next";
import { Suspense } from "react";

import { ResetPasswordForm } from "@/components/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Set a new password · IndiScreener",
  robots: { index: false, follow: false },
};

export default function ResetPasswordPage() {
  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 px-6 py-14 lg:py-20">
      <h1 className="font-display text-section-heading text-text-primary">
        Set a new password
      </h1>
      {/* Required: the form reads the token with useSearchParams. */}
      <Suspense fallback={<p className="text-body text-text-secondary">Loading…</p>}>
        <ResetPasswordForm />
      </Suspense>
    </main>
  );
}
