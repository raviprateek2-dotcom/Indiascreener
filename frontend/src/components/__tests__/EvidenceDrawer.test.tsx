import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { EvidenceDrawer } from "../EvidenceDrawer";
import type { EvidencePayload } from "@/lib/types";

const mockEvidence: EvidencePayload = {
  conclusion: "Strong Financial Quality (8.5/10) backed by robust operational cash conversion.",
  methodology: "Piotroski Fundamental Matrix & OCF Realization Ratio",
  formula: "0.40 * Piotroski_Scaled + 0.30 * CFO_Conversion + 0.30 * ROCE_Score",
  variables: [
    { name: "Piotroski F-Score", value: "8/9", benchmark: ">= 7 (Strong)" },
    { name: "CFO / PAT Conversion", value: "1.25x", benchmark: ">= 1.0x" },
    { name: "ROCE", value: "28.5%", benchmark: ">= 15.0%" },
  ],
  period: "FY2024-2025 (Ended 2025-03-31)",
  source: "BSE/NSE Regulatory Disclosures & Audited Annual Financials via IndianAPI",
  document_vault_ref: "ANNUAL_REPORT",
};

describe("EvidenceDrawer", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("does not render when isOpen is false", () => {
    const { container } = render(
      <EvidenceDrawer
        isOpen={false}
        onClose={vi.fn()}
        dimensionTitle="Financial Quality"
        score={8.5}
        verdict="Strong"
        evidence={mockEvidence}
        symbol="TCS"
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it("renders 6-step audit trail when isOpen is true", () => {
    render(
      <EvidenceDrawer
        isOpen={true}
        onClose={vi.fn()}
        dimensionTitle="Financial Quality"
        score={8.5}
        verdict="Strong"
        evidence={mockEvidence}
        symbol="TCS"
      />
    );

    expect(screen.getByTestId("evidence-drawer")).toBeInTheDocument();
    expect(screen.getByText(/Financial Quality Evidence Audit/i)).toBeInTheDocument();
    expect(screen.getByText("TCS")).toBeInTheDocument();

    // Step 1: Conclusion
    expect(screen.getByText(mockEvidence.conclusion)).toBeInTheDocument();
    expect(screen.getByText("8.5/10")).toBeInTheDocument();

    // Step 2: Methodology
    expect(screen.getByText(mockEvidence.methodology)).toBeInTheDocument();

    // Step 3: Formula
    expect(screen.getByText(mockEvidence.formula)).toBeInTheDocument();

    // Step 4: Variables
    expect(screen.getByText("Piotroski F-Score")).toBeInTheDocument();
    expect(screen.getByText("8/9")).toBeInTheDocument();
    expect(screen.getByText("1.25x")).toBeInTheDocument();
    expect(screen.getByText("28.5%")).toBeInTheDocument();

    // Step 5 & 6: Period and Source
    expect(screen.getByText(mockEvidence.period)).toBeInTheDocument();
    expect(screen.getByText(mockEvidence.source)).toBeInTheDocument();

    // Zero-Fabrication Guarantee
    expect(screen.getByText(/TheScreener Zero-Fabrication Guarantee/i)).toBeInTheDocument();
  });

  it("triggers onClose when close button is clicked", () => {
    const handleClose = vi.fn();
    render(
      <EvidenceDrawer
        isOpen={true}
        onClose={handleClose}
        dimensionTitle="Financial Quality"
        score={8.5}
        verdict="Strong"
        evidence={mockEvidence}
        symbol="TCS"
      />
    );

    fireEvent.click(screen.getByTestId("evidence-drawer-close"));
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it("copies audit trail to clipboard on copy click", async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: {
        writeText: writeTextMock,
      },
    });

    render(
      <EvidenceDrawer
        isOpen={true}
        onClose={vi.fn()}
        dimensionTitle="Financial Quality"
        score={8.5}
        verdict="Strong"
        evidence={mockEvidence}
        symbol="TCS"
      />
    );

    const copyBtn = screen.getByTestId("evidence-drawer-copy");
    await act(async () => {
      fireEvent.click(copyBtn);
    });

    expect(writeTextMock).toHaveBeenCalledTimes(1);
    expect(writeTextMock.mock.calls[0][0]).toContain("TheScreener Evidence Audit Trail: Financial Quality (TCS)");
  });
});
