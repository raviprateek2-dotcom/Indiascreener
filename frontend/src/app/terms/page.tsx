import type { Metadata } from "next";
import Link from "next/link";
import { Disclaimer } from "@/components/Disclaimer";

export const metadata: Metadata = {
  title: "Terms of Service — IndiScreener",
  description:
    "Terms and conditions for using IndiScreener. Fundamental financial research and screening platform.",
};

export default function TermsPage() {
  return (
    <main id="main-content" className="mx-auto max-w-4xl px-6 py-10 lg:px-8 lg:py-16">
      <header className="flex flex-col gap-2 border-b border-border pb-8">
        <h1 className="font-display text-hero text-text-primary">Terms of Service</h1>
        <p className="text-body text-text-secondary">
          Last updated: August 16, 2026. Please read these terms carefully before using IndiScreener.
        </p>
      </header>

      <div className="flex flex-col gap-8 pt-8 text-body text-text-secondary leading-relaxed">
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-section-heading text-text-primary">1. Informational Purposes Only</h2>
          <p>
            IndiScreener is an analytical and educational platform designed to help users filter, analyze, and
            visualize publicly reported financial and market data.
          </p>
          <p className="font-medium text-text-primary">
            IndiScreener is not a SEBI-registered investment advisor or research analyst. No content, calculations,
            metrics, or screen results on this website constitute financial, investment, legal, or tax advice.
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-section-heading text-text-primary">2. No Guarantee of Accuracy</h2>
          <p>
            Financial statements, corporate actions, and market data are aggregated from publicly available exchange
            filings and regulatory disclosures. While we strive to maintain high standards of data integrity and
            systematic verification, we make no representations or warranties regarding the absolute completeness,
            timeliness, or error-free nature of any data.
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-section-heading text-text-primary">3. User Accounts and Fair Use</h2>
          <p>
            You are responsible for maintaining the confidentiality of your account credentials. You agree not to
            abuse our application programming interfaces (APIs) or engage in automated scraping that degrades the
            service for other users.
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-section-heading text-text-primary">4. Limitation of Liability</h2>
          <p>
            Under no circumstances shall IndiScreener or its contributors be held liable for any direct, indirect,
            incidental, or consequential investment losses resulting from the use of or inability to use this platform.
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-section-heading text-text-primary">5. Contact & Questions</h2>
          <p>
            If you have questions regarding these terms, please contact us or explore our{" "}
            <Link href="/about" className="text-text-primary underline decoration-accent underline-offset-4">
              About & Philosophy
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
