import type { Metadata } from "next";
import Link from "next/link";

import { AuthForm } from "@/components/AuthForm";
import { Disclaimer } from "@/components/Disclaimer";
import { SocialLoginButtons } from "@/components/SocialLoginButtons";

export const metadata: Metadata = {
  title: "Create Account",
  robots: { index: false, follow: true },
};

export default function SignupPage() {
  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 px-6 py-14 lg:py-20">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-section-heading text-text-primary">
          Create an account
        </h1>
        <p className="text-body text-text-secondary">
          An account adds a watchlist and price and corporate-action alerts.
          Screening, company pages and fund data work without one.
        </p>
      </div>

      <AuthForm mode="signup" />

      <SocialLoginButtons />

      <p className="border-t border-border pt-5 text-body text-text-secondary">
        Already have an account?{" "}
        <Link
          href="/login"
          className="text-text-primary underline decoration-border underline-offset-4 hover:decoration-accent"
        >
          Sign in
        </Link>
        .
      </p>

      {/* Stated at the point of signing up, not only on pages showing
          signals — this is where someone decides what the product is. */}
      <Disclaimer />
    </main>
  );
}
