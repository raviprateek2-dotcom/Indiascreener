import type { Metadata } from "next";
import Link from "next/link";

import { AuthForm } from "@/components/AuthForm";
import { SocialLoginButtons } from "@/components/SocialLoginButtons";

export const metadata: Metadata = {
  title: "Sign In",
  // noindex: a sign-in form has nothing to offer search, and indexing it
  // just competes with the pages that do.
  robots: { index: false, follow: true },
};

export default function LoginPage() {
  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 px-6 py-14 lg:py-20">
      <h1 className="font-display text-section-heading text-text-primary">
        Sign in
      </h1>

      <AuthForm mode="login" />

      <SocialLoginButtons />

      <div className="flex flex-col gap-2 border-t border-border pt-5 text-body text-text-secondary">
        <p>
          No account yet?{" "}
          <Link
            href="/signup"
            className="text-text-primary underline decoration-border underline-offset-4 hover:decoration-accent"
          >
            Create one
          </Link>
          .
        </p>
        <p>
          <Link
            href="/forgot-password"
            className="underline decoration-border underline-offset-4 hover:decoration-accent"
          >
            Forgotten your password?
          </Link>
        </p>
      </div>
    </main>
  );
}
