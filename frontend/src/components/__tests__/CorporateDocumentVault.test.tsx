import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { CorporateDocumentVault } from "../CorporateDocumentVault";
import type { AnnouncementRecord } from "@/lib/types";

const mockRecords: AnnouncementRecord[] = [
  {
    date: "2025-07-20",
    category: "Financial Results",
    title: "Audited Financial Results & Integrated Annual Report for FY2025",
    source_url: "https://example.com/reports/annual_report_fy25.pdf",
  },
  {
    date: "2025-07-15",
    category: "Investor Presentation",
    title: "Q1 FY2026 Investor Presentation and Earnings Deck",
    source_url: "https://example.com/reports/q1_fy26_presentation.pdf",
  },
  {
    date: "2025-07-16",
    category: "Concall Transcript",
    title: "Earnings Conference Call Transcript - Q1 FY2026",
    source_url: "https://example.com/reports/concall_q1fy26.pdf",
  },
  {
    date: "2025-05-10",
    category: "Board Meeting Outcome",
    title: "Outcome of Board Meeting - Recommendation of Final Dividend of Rs 28/share",
    source_url: "https://example.com/reports/board_outcome_may25.pdf",
  },
  {
    date: "2025-04-01",
    category: "Shareholding Disclosure",
    title: "SEBI SAST Regulation 31(4) Annual Encumbrance Disclosure",
    source_url: null,
  },
];

describe("CorporateDocumentVault", () => {
  it("renders the document vault with total indexed count and category tabs", () => {
    render(
      <CorporateDocumentVault
        records={mockRecords}
        companyName="Infosys Limited"
        symbol="INFY"
      />
    );

    expect(screen.getByRole("heading", { name: /Corporate Filings & Document Vault/i })).toBeInTheDocument();
    expect(screen.getByText(/5 Filings/i)).toBeInTheDocument();

    // Verify all category tabs are present
    expect(screen.getByRole("tab", { name: /All Documents/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Annual Reports/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Investor Presentations/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Concalls & Audio/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Board Outcomes/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Regulatory/i })).toBeInTheDocument();
  });

  it("filters documents when clicking a category tab", () => {
    render(
      <CorporateDocumentVault
        records={mockRecords}
        companyName="Infosys Limited"
        symbol="INFY"
      />
    );

    // Filter to Annual Reports
    fireEvent.click(screen.getByRole("tab", { name: /Annual Reports/i }));

    expect(
      screen.getByText("Audited Financial Results & Integrated Annual Report for FY2025")
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Q1 FY2026 Investor Presentation and Earnings Deck")
    ).not.toBeInTheDocument();
  });

  it("filters documents based on search query input", () => {
    render(
      <CorporateDocumentVault
        records={mockRecords}
        companyName="Infosys Limited"
        symbol="INFY"
      />
    );

    const input = screen.getByPlaceholderText(/Search filings & keywords/i);
    fireEvent.change(input, { target: { value: "dividend" } });

    expect(
      screen.getByText(/Outcome of Board Meeting - Recommendation of Final Dividend/i)
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Audited Financial Results & Integrated Annual Report/i)
    ).not.toBeInTheDocument();
  });

  it("opens and closes the in-app document preview modal", () => {
    render(
      <CorporateDocumentVault
        records={mockRecords}
        companyName="Infosys Limited"
        symbol="INFY"
      />
    );

    const previewButtons = screen.getAllByRole("button", { name: /Preview/i });
    fireEvent.click(previewButtons[0]);

    // Modal should be open
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText(/Filing Intelligence/i)).toBeInTheDocument();
    expect(screen.getByText(/Regulatory Assurance/i)).toBeInTheDocument();

    // Close modal
    const closeBtn = screen.getByLabelText(/Close document preview/i);
    fireEvent.click(closeBtn);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("renders an empty state when no documents exist", () => {
    render(
      <CorporateDocumentVault
        records={[]}
        companyName="Infosys Limited"
        symbol="INFY"
      />
    );

    expect(screen.getByText(/No statutory exchange announcements/i)).toBeInTheDocument();
  });
});
