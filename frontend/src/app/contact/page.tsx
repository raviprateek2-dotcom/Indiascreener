import type { Metadata } from "next";
import Link from "next/link";
import { Disclaimer } from "@/components/Disclaimer";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "How to reach TheScreener — support, billing questions, data corrections, and grievances.",
};

export default function ContactPage() {
  return (
    <main id="main-content" className="mx-auto max-w-4xl px-6 py-10 lg:px-8 lg:py-16">
      <header className="flex flex-col gap-2 border-b border-border pb-8">
        <h1 className="font-display text-hero text-text-primary">Contact Us</h1>
        <p className="text-body text-text-secondary">
          TheScreener is an online service run from India. Email is the fastest way to reach us, and we read
          every message.
        </p>
      </header>

      <div className="flex flex-col gap-8 pt-8 text-body text-text-secondary leading-relaxed">
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-section-heading text-text-primary">Email</h2>
          <p>
            For anything — support, billing, feedback, or a bug — write to{" "}
            <a href="mailto:support@thescreener.in" className="text-text-primary underline decoration-accent underline-offset-4">
              support@thescreener.in
            </a>
            . We aim to reply within 2 business days.
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-section-heading text-text-primary">Billing &amp; subscriptions</h2>
          <p>
            Questions about a charge, a renewal, or a refund are covered in our{" "}
            <Link href="/refund" className="text-text-primary underline decoration-accent underline-offset-4">
              Refund &amp; Cancellation Policy
            </Link>
            . If you still need help, email us with your Razorpay payment or order ID and we will sort it out.
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-section-heading text-text-primary">Data corrections</h2>
          <p>
            All figures are aggregated from public exchange filings and market data. If a number looks wrong for a
            company, tell us the ticker and what you expected — we verify against source and correct genuine errors.
            Note that this is informational data, not investment advice.
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-section-heading text-text-primary">Grievances</h2>
          <p>
            For a formal grievance regarding your account, a payment, or your data, email{" "}
            <a href="mailto:support@thescreener.in" className="text-text-primary underline decoration-accent underline-offset-4">
              support@thescreener.in
            </a>{" "}
            with “Grievance” in the subject line. We will acknowledge within 2 business days and work to resolve it
            promptly.
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-section-heading text-text-primary">More about us</h2>
          <p>
            Read our{" "}
            <Link href="/about" className="text-text-primary underline decoration-accent underline-offset-4">
              Philosophy &amp; Team
            </Link>
            , the{" "}
            <Link href="/terms" className="text-text-primary underline decoration-accent underline-offset-4">
              Terms of Service
            </Link>
            , and our{" "}
            <Link href="/privacy" className="text-text-primary underline decoration-accent underline-offset-4">
              Privacy Policy
            </Link>
            .
          </p>
        </section>
      </div>

      <div className="mt-12">
        <Disclaimer />
      </div>
    </main>
  );
}
