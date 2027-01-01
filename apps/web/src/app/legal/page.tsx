import React from "react";
import { Banner, Card, PageHeroBand, Tag } from "@/components/Primitives";

export default function LegalPage() {
  return (
    <div className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
      <PageHeroBand
        title="Legal, DPDP & Compliance Disclosures"
        subtitle="SEBI non-advisory boundaries, DPDP Act 2023 data principal rights, and RBI e-mandate terms."
        pills={["SEBI Non-Advisory", "DPDP Act 2023", "WCAG 2.1 AA"]}
        motif="shield"
      />
      <div style={{ marginBottom: 16 }}>
        <Banner tone="warn">
          <span>
            <strong>DRAFT FOR COUNSEL REVIEW:</strong> These legal and
            compliance texts are drafts awaiting securities-law and corporate
            counsel sign-off prior to any paid tier launch.
          </span>
        </Banner>
      </div>

      <div className="grid-auto">
        <Card>
          <Tag>SEBI Disclaimer</Tag>
          <h2 style={{ fontSize: 16, margin: "8px 0" }}>
            Non-Advisory Educational Terminal
          </h2>
          <p
            style={{ fontSize: 13, color: "var(--text-secondary)", margin: 0 }}
          >
            Indiscreener provides educational analysis of public NSE and BSE
            filings using end-of-day (EOD) data. Nothing on this site
            constitutes investment advice, stock tips, target prices, or
            research reports under SEBI (Research Analysts) Regulations, 2014.
            No warranty is made on real-time accuracy.
          </p>
        </Card>

        <Card>
          <Tag>DPDP Act, 2023</Tag>
          <h2 style={{ fontSize: 16, margin: "8px 0" }}>
            Privacy Policy, Cross-Border Processing &amp; Grievance Officer
          </h2>
          <p
            style={{ fontSize: 13, color: "var(--text-secondary)", margin: 0 }}
          >
            Browser storage includes preferences, recent companies, a signed-in
            session token, and tab-scoped guest symbols, research drafts and
            page restore state. Account records include email, name, account
            settings, saved watchlists and any imported holdings. Account
            profile and holding quantities or costs are not persisted in browser
            storage. Prompts submitted to Research AI may be processed by
            third-party LLM providers outside India; avoid entering sensitive
            personal data in research queries. Data principals may export or
            erase their data under Sections 11–12. Grievance Officer:{" "}
            <a href="mailto:grievance@indiscreener.in">
              grievance@indiscreener.in
            </a>
            .
          </p>
        </Card>

        <Card>
          <Tag>Billing &amp; Refunds</Tag>
          <h2 style={{ fontSize: 16, margin: "8px 0" }}>
            Subscription, Cancellation &amp; RBI E-Mandates
          </h2>
          <p
            style={{ fontSize: 13, color: "var(--text-secondary)", margin: 0 }}
          >
            Billing is currently disabled (test mode). Once enabled after
            counsel review, subscriptions cancel at period end with pre-debit
            notifications per RBI recurring-payment rules and pro-rata refund
            terms published before checkout.
          </p>
        </Card>

        <Card>
          <Tag>Attribution &amp; A11y</Tag>
          <h2 style={{ fontSize: 16, margin: "8px 0" }}>
            Data Sources &amp; WCAG 2.1 AA Statement
          </h2>
          <p
            style={{ fontSize: 13, color: "var(--text-secondary)", margin: 0 }}
          >
            EOD prices sourced from NSE/BSE Bhavcopy; financials from NSE/BSE
            XBRL; macro benchmarks from RBI. Designed for WCAG 2.1 AA keyboard
            navigation, screen-reader landmarks, and reduced-motion preferences.
          </p>
        </Card>
      </div>
    </div>
  );
}
