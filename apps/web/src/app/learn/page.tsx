import React from "react";
import Link from "next/link";
import { Card, PageHeroBand, Tag } from "@/components/Primitives";

export default function LearnPage() {
  return (
    <div className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
      <PageHeroBand
        title="Reading the Filings"
        subtitle="Plain-English explainers on Ind-AS XBRL, forensic scores, and Reverse DCF."
        pills={["Ind-AS XBRL", "Beneish M-Score", "Reverse DCF"]}
        motif="table"
      />
      <div className="grid-3">
        <Card surface theme="card-theme-emerald" motif="table">
          <div>
            <Tag>Explainer | XBRL</Tag>
            <h2 style={{ fontSize: 18, margin: "10px 0 6px" }}>
              1. Reading Ind-AS XBRL Contexts
            </h2>
            <p style={{ color: "var(--text-secondary)", fontSize: 13 }}>
              How quarterly (OneD) and annual (FourD / OneI) XML tags map
              cleanly to P&amp;L, Balance Sheet, and Cash Flow rows.
            </p>
          </div>
          <Link
            href="/methodology"
            className="link-accent"
            style={{ fontSize: 13 }}
          >
            Read methodology →
          </Link>
        </Card>
        <Card surface theme="card-theme-crimson" motif="shield">
          <div>
            <Tag>Explainer | Forensics</Tag>
            <h2 style={{ fontSize: 18, margin: "10px 0 6px" }}>
              2. Beneish M-Score &amp; Accruals
            </h2>
            <p style={{ color: "var(--text-secondary)", fontSize: 13 }}>
              Why DSRI, GMI, and TATA highlight receivable build-ups and
              earnings quality divergence.
            </p>
          </div>
          <Link
            href="/company/TCS#forensics"
            className="link-accent"
            style={{ fontSize: 13 }}
          >
            Inspect TCS forensics →
          </Link>
        </Card>
        <Card surface theme="card-theme-sapphire" motif="trend">
          <div>
            <Tag>Explainer | Valuation</Tag>
            <h2 style={{ fontSize: 18, margin: "10px 0 6px" }}>
              3. Reverse DCF Sensitivity Grids
            </h2>
            <p style={{ color: "var(--text-secondary)", fontSize: 13 }}>
              Solving for market-implied 10-year FCF growth across WACC and
              terminal multiple bands.
            </p>
          </div>
          <Link
            href="/company/ABB#forensics"
            className="link-accent"
            style={{ fontSize: 13 }}
          >
            Inspect ABB Reverse DCF →
          </Link>
        </Card>
      </div>
    </div>
  );
}
