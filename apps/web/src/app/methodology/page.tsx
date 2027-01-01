import React from "react";
import Link from "next/link";
import { Card, PageHeroBand } from "@/components/Primitives";

export default function MethodologyPage() {
  return (
    <div className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
      <PageHeroBand
        title="How We Calculate"
        subtitle="Audit-grade financial arithmetic, exchange provenance, and SEBI non-advisory governance."
        pills={["Decimal.js", "PostgreSQL NUMERIC", "NSE / BSE XBRL"]}
        motif="shield"
      />
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <Card>
          <h2 style={{ margin: "0 0 8px", fontSize: 18 }}>
            Exact Financial Arithmetic
          </h2>
          <p style={{ margin: 0, color: "var(--text-secondary)" }}>
            All ratios, Beneish M-Score components, DuPont decompositions, and
            Reverse DCF matrices are calculated using <code>Decimal.js</code>{" "}
            and PostgreSQL <code>NUMERIC</code> without floating-point drift.
          </p>
        </Card>
        <Card>
          <h2 style={{ margin: "0 0 8px", fontSize: 18 }}>
            Exchange Provenance &amp; Freshness
          </h2>
          <p style={{ margin: 0, color: "var(--text-secondary)" }}>
            End-of-day prices derive from NSE UDiFF Bhavcopy and BSE Bhavcopy;
            quarterly &amp; annual financials from NSE Integrated Filing Ind-AS
            XBRL; ownership from NSE Shareholding Patterns. Verify live dataset
            timestamps on{" "}
            <Link href="/status" className="link-accent">
              /status
            </Link>
            .
          </p>
        </Card>
        <Card>
          <h2 style={{ margin: "0 0 8px", fontSize: 18 }}>
            SEBI Non-Advisory &amp; Accessibility Statement
          </h2>
          <p style={{ margin: 0, color: "var(--text-secondary)" }}>
            Indiscreener provides educational analysis of public filings only
            and is not investment advice under SEBI (Research Analysts)
            Regulations, 2014. Interface targets WCAG 2.1 AA with keyboard
            navigation, visible focus rings, and reduced-motion support.
          </p>
        </Card>
      </div>
    </div>
  );
}
