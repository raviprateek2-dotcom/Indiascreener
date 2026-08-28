import type { Metadata } from "next";
import Link from "next/link";
import { Disclaimer } from "@/components/Disclaimer";

export const metadata: Metadata = {
  title: "Refund & Cancellation Policy",
  description:
    "How Pro subscription cancellations and refunds work on TheScreener, including how to cancel and how to request a refund.",
};

export default function RefundPolicyPage() {
  return (
    <main id="main-content" className="mx-auto max-w-4xl px-6 py-10 lg:px-8 lg:py-16">
      <header className="flex flex-col gap-2 border-b border-border pb-8">
        <h1 className="font-display text-hero text-text-primary">Refund &amp; Cancellation Policy</h1>
        <p className="text-body text-text-secondary">
          Last updated: August 28, 2026. This policy explains how cancellations and refunds work for the
          TheScreener Pro subscription.
        </p>
      </header>

      <div className="flex flex-col gap-8 pt-8 text-body text-text-secondary leading-relaxed">
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-section-heading text-text-primary">1. What this covers</h2>
          <p>
            This policy applies to the paid <span className="font-medium text-text-primary">TheScreener Pro</span>{" "}
            subscription, purchased and billed securely through our payment partner, Razorpay. The Free plan carries
            no charge, so there is nothing to cancel or refund.
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-section-heading text-text-primary">2. Cancelling your subscription</h2>
          <p>
            You can cancel at any time from your{" "}
            <Link href="/account" className="text-text-primary underline decoration-accent underline-offset-4">
              account settings
            </Link>
            , or by emailing us at{" "}
            <a href="mailto:support@thescreener.in" className="text-text-primary underline decoration-accent underline-offset-4">
              support@thescreener.in
            </a>
            . Cancellation stops all future renewals. Your Pro access remains active until the end of the billing
            period you have already paid for — you are never charged again after you cancel.
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-section-heading text-text-primary">3. Refunds</h2>
          <p>
            TheScreener Pro is a digital service with immediate access, so subscription fees are generally
            non-refundable once a billing period has begun. We will, however, always issue a{" "}
            <span className="font-medium text-text-primary">full refund</span> in these cases:
          </p>
          <ul className="flex flex-col gap-2 pl-5 list-disc marker:text-accent">
            <li>A duplicate charge, or a charge caused by a technical or billing error.</li>
            <li>You were billed after a confirmed cancellation.</li>
            <li>
              A first-time purchase where you request a refund within{" "}
              <span className="font-medium text-text-primary">7 days</span> and have not made substantial use of Pro
              features.
            </li>
          </ul>
          <p>
            Refunds are made to your original payment method through Razorpay and typically settle within 5–7
            business days, depending on your bank or card issuer.
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-section-heading text-text-primary">4. How to request a refund</h2>
          <p>
            Email{" "}
            <a href="mailto:support@thescreener.in" className="text-text-primary underline decoration-accent underline-offset-4">
              support@thescreener.in
            </a>{" "}
            from the address on your account, with your Razorpay payment or order ID and a short note on the reason.
            We aim to respond within 2 business days. See our{" "}
            <Link href="/contact" className="text-text-primary underline decoration-accent underline-offset-4">
              Contact
            </Link>{" "}
            page for other ways to reach us.
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-section-heading text-text-primary">5. Payment disputes</h2>
          <p>
            If something looks wrong with a charge, please contact us before raising a bank chargeback — a quick
            email almost always resolves it faster, and lets us correct any error at our end directly.
          </p>
        </section>
      </div>

      <div className="mt-12">
        <Disclaimer />
      </div>
    </main>
  );
}
