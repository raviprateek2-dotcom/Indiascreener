import type { Metadata } from "next";
import Link from "next/link";
import { Disclaimer } from "@/components/Disclaimer";

export const metadata: Metadata = {
  title: "Privacy Policy — IndiScreener",
  description:
    "Privacy policy and data protection practices for IndiScreener. We respect your privacy and collect minimal data.",
};

export default function PrivacyPage() {
  return (
    <main id="main-content" className="mx-auto max-w-4xl px-6 py-10 lg:px-8 lg:py-16">
      <header className="flex flex-col gap-2 border-b border-border pb-8">
        <h1 className="font-display text-hero text-text-primary">Privacy Policy</h1>
        <p className="text-body text-text-secondary">
          Last updated: August 16, 2026. Your privacy is paramount.
        </p>
      </header>

      <div className="flex flex-col gap-8 pt-8 text-body text-text-secondary leading-relaxed">
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-section-heading text-text-primary">1. Our Privacy Philosophy</h2>
          <p>
            IndiScreener is built on a minimal-data paradigm. We do not sell your personal data, we do not track you
            across the web, and we do not use third-party advertising trackers.
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-section-heading text-text-primary">2. Information We Collect</h2>
          <ul className="list-disc pl-5 flex flex-col gap-2">
            <li>
              <strong className="text-text-primary">Account Data:</strong> If you create an account, we store your
              email address, hashed credentials, and verification status.
            </li>
            <li>
              <strong className="text-text-primary">User-Created Content:</strong> Custom screens, saved watchlists,
              portfolio transactions, and alerts you create within your account.
            </li>
            <li>
              <strong className="text-text-primary">Privacy-Preserving Analytics:</strong> We use privacy-friendly
              first-party analytics (Umami) to understand aggregate usage trends without storing personal identifiers or
              third-party cookies.
            </li>
          </ul>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-section-heading text-text-primary">3. How Your Data Is Stored</h2>
          <p>
            All authenticated data is stored securely in encrypted databases. Access to personal watchlists and alerts
            is strictly restricted to your authenticated session.
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-section-heading text-text-primary">4. Data Deletion and Portability</h2>
          <p>
            You have full ownership of your data. You can export your portfolio transactions and screens at any time via
            our CSV/Excel export tools, or request account deletion through your account dashboard.
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-section-heading text-text-primary">5. Contact</h2>
          <p>
            For privacy inquiries, please visit our{" "}
            <Link href="/about" className="text-text-primary underline decoration-accent underline-offset-4">
              About
            </Link>{" "}
            page.
          </p>
        </section>
      </div>

      <div className="mt-12">
        <Disclaimer />
      </div>
    </main>
  );
}
