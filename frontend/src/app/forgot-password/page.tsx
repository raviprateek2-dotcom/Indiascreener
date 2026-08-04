import type { Metadata } from "next";

import { ForgotPasswordForm } from "@/components/ForgotPasswordForm";

export const metadata: Metadata = {
  title: "Reset your password · IndiScreener",
  robots: { index: false, follow: false },
};

export default function ForgotPasswordPage() {
  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 px-6 py-14 lg:py-20">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-section-heading text-text-primary">
          Reset your password
        </h1>
        <p className="text-body text-text-secondary">
          Enter the email address on your account and we&apos;ll send a link to
          set a new password.
        </p>
      </div>
      <ForgotPasswordForm />
    </main>
  );
}
