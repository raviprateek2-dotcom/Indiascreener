"use client";

import React from "react";
import { Users, Award, FileCheck2, Scale } from "lucide-react";

export interface GovernanceAuditData {
  symbol: string;
  company_name: string;
  executive_pay: {
    ceo_name: string;
    total_remuneration_cr: number;
    pay_as_pct_pat: number;
    sebi_limit_pct: number;
    is_within_limit: boolean;
    median_employee_pay_ratio: number;
  };
  auditor_governance: {
    auditor_firm: string;
    tenure_years: number;
    tenure_limit_years: number;
    audit_fees_cr: number;
    fees_growth_yoy_pct: number;
    qualified_opinion: boolean;
  };
  board_composition: {
    total_directors: number;
    independent_directors: number;
    independent_pct: number;
    sebi_mandated_pct: number;
    women_directors: number;
    audit_committee_independent_pct: number;
  };
  related_party_transactions: {
    total_rpt_cr: number;
    rpt_as_pct_revenue: number;
    high_risk_loans_to_promoter: boolean;
  };
}

export const SAMPLE_GOVERNANCE: GovernanceAuditData = {
  symbol: "TCS",
  company_name: "Tata Consultancy Services Ltd",
  executive_pay: {
    ceo_name: "K. Krithivasan (MD & CEO)",
    total_remuneration_cr: 25.3,
    pay_as_pct_pat: 0.05, // 0.05% of ₹46,000 Cr PAT
    sebi_limit_pct: 5.0,
    is_within_limit: true,
    median_employee_pay_ratio: 380,
  },
  auditor_governance: {
    auditor_firm: "B S R & Co. LLP (KPMG Network)",
    tenure_years: 4,
    tenure_limit_years: 10,
    audit_fees_cr: 18.5,
    fees_growth_yoy_pct: 4.2,
    qualified_opinion: false,
  },
  board_composition: {
    total_directors: 10,
    independent_directors: 6,
    independent_pct: 60.0,
    sebi_mandated_pct: 50.0,
    women_directors: 2,
    audit_committee_independent_pct: 100.0,
  },
  related_party_transactions: {
    total_rpt_cr: 1420,
    rpt_as_pct_revenue: 0.58,
    high_risk_loans_to_promoter: false,
  },
};

export function GovernanceAuditRadar({ data = SAMPLE_GOVERNANCE }: { data?: GovernanceAuditData }) {
  return (
    <div className="w-full flex flex-col gap-5 rounded-xl border border-border bg-surface p-4 sm:p-6 shadow-xs">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/70 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-gain/10 border border-gain/20">
            <Scale className="w-5 h-5 text-gain" />
          </div>
          <div>
            <h3 className="font-display font-bold text-lg text-text-primary flex items-center gap-2">
              <span>Corporate Governance &amp; Executive Remuneration Audit</span>
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-gain/10 text-gain border border-gain/20">
                SEBI COMPLIANT
              </span>
            </h3>
            <p className="text-xs text-text-secondary">
              Promoter &amp; CEO pay ceiling diagnostics, statutory auditor tenure rotation, and independent board oversight.
            </p>
          </div>
        </div>
      </div>

      {/* 3 Core Governance Pillar Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Pillar 1: Executive Remuneration */}
        <div className="p-4 rounded-xl border border-border/70 bg-surface-elevated/40 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between border-b border-border/60 pb-2">
              <span className="font-mono font-bold text-xs uppercase text-text-primary flex items-center gap-1.5">
                <Award className="w-4 h-4 text-accent" />
                CEO &amp; Promoter Pay
              </span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-gain/15 text-gain">
                {data.executive_pay.is_within_limit ? "CLEAN" : "OUTLIER"}
              </span>
            </div>

            <div className="mt-2.5 flex flex-col gap-1.5 text-xs tabular-nums">
              <div className="flex items-center justify-between">
                <span className="text-text-muted">Total Remuneration:</span>
                <span className="font-bold text-text-primary">₹{data.executive_pay.total_remuneration_cr} Cr</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-text-muted">Pay as % of Net Profit:</span>
                <span className="font-bold text-gain">{data.executive_pay.pay_as_pct_pat}%</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-text-muted">SEBI Statutory Ceiling:</span>
                <span className="text-text-secondary font-mono">{data.executive_pay.sebi_limit_pct}% max</span>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-text-muted border-t border-border/40 pt-2">
            CEO salary is just {data.executive_pay.pay_as_pct_pat}% of PAT, well within SEBI&apos;s 5% cap.
          </p>
        </div>

        {/* Pillar 2: Auditor Tenure & Independence */}
        <div className="p-4 rounded-xl border border-border/70 bg-surface-elevated/40 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between border-b border-border/60 pb-2">
              <span className="font-mono font-bold text-xs uppercase text-text-primary flex items-center gap-1.5">
                <FileCheck2 className="w-4 h-4 text-accent" />
                Statutory Auditor
              </span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-gain/15 text-gain">
                {data.auditor_governance.tenure_years < data.auditor_governance.tenure_limit_years ? "ROTATED" : "TENURE RISK"}
              </span>
            </div>

            <div className="mt-2.5 flex flex-col gap-1.5 text-xs tabular-nums">
              <div className="flex items-center justify-between">
                <span className="text-text-muted">Auditing Firm:</span>
                <span className="font-bold text-text-primary text-[11px] truncate max-w-[130px]">{data.auditor_governance.auditor_firm}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-text-muted">Auditor Tenure:</span>
                <span className="font-bold text-text-primary">{data.auditor_governance.tenure_years} of 10 Years Max</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-text-muted">Audit Fees Growth:</span>
                <span className="text-text-secondary font-mono">+{data.auditor_governance.fees_growth_yoy_pct}% YoY</span>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-text-muted border-t border-border/40 pt-2">
            Clean unmodified audit opinion with no material qualification.
          </p>
        </div>

        {/* Pillar 3: Board Independence & Committees */}
        <div className="p-4 rounded-xl border border-border/70 bg-surface-elevated/40 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between border-b border-border/60 pb-2">
              <span className="font-mono font-bold text-xs uppercase text-text-primary flex items-center gap-1.5">
                <Users className="w-4 h-4 text-accent" />
                Board Independence
              </span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-gain/15 text-gain">
                {data.board_composition.independent_pct >= data.board_composition.sebi_mandated_pct ? "INDEPENDENT" : "RISK"}
              </span>
            </div>

            <div className="mt-2.5 flex flex-col gap-1.5 text-xs tabular-nums">
              <div className="flex items-center justify-between">
                <span className="text-text-muted">Independent Directors:</span>
                <span className="font-bold text-gain">{data.board_composition.independent_pct}% ({data.board_composition.independent_directors}/{data.board_composition.total_directors})</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-text-muted">Audit Committee:</span>
                <span className="font-bold text-gain">{data.board_composition.audit_committee_independent_pct}% Independent</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-text-muted">Women Directors:</span>
                <span className="font-semibold text-text-primary">{data.board_composition.women_directors} Board Members</span>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-text-muted border-t border-border/40 pt-2">
            Exceeds SEBI LODR Regulation 17 requirement of 50% independent board ratio.
          </p>
        </div>
      </div>
    </div>
  );
}
