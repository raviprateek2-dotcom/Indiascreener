import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { WhatChangedCard } from "@/components/WhatChangedCard";
import type { WhatChangedResponse } from "@/lib/types";

describe("WhatChangedCard", () => {
  it("renders empty state gracefully when data has insufficient periods", () => {
    const mockData: WhatChangedResponse = {
      symbol: "NEWIPO",
      has_sufficient_data: false,
      reason: "Minimum 2 fiscal reporting periods required for delta analysis.",
      as_of_period: "2024-2025",
      previous_period: null,
      overall_trajectory: "NEUTRAL",
      total_shifts_detected: 0,
      material_changes: [],
    };

    render(<WhatChangedCard data={mockData} symbol="NEWIPO" />);
    expect(screen.getByTestId("what-changed-empty")).toBeInTheDocument();
    expect(screen.getByText(/Comparative financial delta analysis requires at least two reported annual filings/i)).toBeInTheDocument();
  });

  it("renders material changes, metric shifts, and impact badges accurately", () => {
    const mockData: WhatChangedResponse = {
      symbol: "RELIANCE",
      has_sufficient_data: true,
      as_of_period: "2024-2025",
      previous_period: "2023-2024",
      overall_trajectory: "DETERIORATING",
      total_shifts_detected: 3,
      material_changes: [
        {
          id: "fcf_divergence",
          severity: 95,
          impact: "WARNING",
          title: "Free Cash Flow Conversion Deterioration",
          metric_shift: "PAT +14.2% YoY, while FCF conversion slowed to 24.5% of profit",
          why_it_matters: "Accounting net profit is growing faster than real cash realization due to working capital expansion.",
          t0_label: "2024-2025",
          t1_label: "2023-2024",
          t0_value: "₹12,400.0 Cr FCF",
          t1_value: "₹31,200.0 Cr FCF",
        },
        {
          id: "debt_surge",
          severity: 87,
          impact: "WARNING",
          title: "Balance Sheet Leverage Escalation",
          metric_shift: "Total debt increased +28.5% YoY to ₹1,45,000.0 Cr",
          why_it_matters: "Rapid debt escalation increases fixed interest obligations and reduces financial flexibility.",
          t0_label: "2024-2025",
          t1_label: "2023-2024",
          t0_value: "₹1,45,000.0 Cr",
          t1_value: "₹1,12,800.0 Cr",
        },
        {
          id: "roce_shift",
          severity: 88,
          impact: "POSITIVE",
          title: "Capital Efficiency Expansion (ROCE)",
          metric_shift: "ROCE moved from 18.2% → 21.4% (+3.2%)",
          why_it_matters: "ROCE measures operational returns on capital employed.",
          t0_label: "2024-2025",
          t1_label: "2023-2024",
          t0_value: "21.4%",
          t1_value: "18.2%",
        },
      ],
    };

    render(<WhatChangedCard data={mockData} symbol="RELIANCE" />);

    expect(screen.getByTestId("what-changed-card")).toBeInTheDocument();
    expect(screen.getByText("What Changed?")).toBeInTheDocument();
    expect(screen.getByText(/2024-2025 vs 2023-2024/i)).toBeInTheDocument();
    expect(screen.getByText(/Net Cautionary Trajectory/i)).toBeInTheDocument();

    // Check titles
    expect(screen.getByText("Free Cash Flow Conversion Deterioration")).toBeInTheDocument();
    expect(screen.getByText("Balance Sheet Leverage Escalation")).toBeInTheDocument();
    expect(screen.getByText("Capital Efficiency Expansion (ROCE)")).toBeInTheDocument();

    // Check metric shifts
    expect(screen.getByText(/PAT \+14\.2% YoY/i)).toBeInTheDocument();
    expect(screen.getByText(/Total debt increased \+28\.5%/i)).toBeInTheDocument();

    // Check value comparison pills
    expect(screen.getByText(/2024-2025: ₹12,400\.0 Cr FCF/i)).toBeInTheDocument();
  });

  it("toggles the 'Why it matters' explanatory drawer on button click", () => {
    const mockData: WhatChangedResponse = {
      symbol: "TCS",
      has_sufficient_data: true,
      as_of_period: "2024-2025",
      previous_period: "2023-2024",
      overall_trajectory: "IMPROVING",
      total_shifts_detected: 1,
      material_changes: [
        {
          id: "opm_shift",
          severity: 90,
          impact: "POSITIVE",
          title: "Operating Margin Expansion",
          metric_shift: "OPM shifted from 24.1% → 26.2% (+210 bps YoY)",
          why_it_matters: "Operating margins indicate pricing power against input costs.",
          t0_label: "2024-2025",
          t1_label: "2023-2024",
          t0_value: "26.2%",
          t1_value: "24.1%",
        },
      ],
    };

    render(<WhatChangedCard data={mockData} symbol="TCS" />);
    expect(screen.queryByText(/Why it matters:/i)).not.toBeInTheDocument();

    const expandBtn = screen.getByRole("button", { name: /expand explanation/i });
    fireEvent.click(expandBtn);

    expect(screen.getByText(/Why it matters:/i)).toBeInTheDocument();
    expect(screen.getByText(/Operating margins indicate pricing power against input costs/i)).toBeInTheDocument();

    const collapseBtn = screen.getByRole("button", { name: /collapse explanation/i });
    fireEvent.click(collapseBtn);
    expect(screen.queryByText(/Why it matters:/i)).not.toBeInTheDocument();
  });
});
