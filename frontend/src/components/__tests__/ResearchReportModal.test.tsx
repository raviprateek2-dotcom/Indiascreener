import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ResearchReportModal } from "../ResearchReportModal";
import { makeCompany } from "@/test/fixtures";

describe("ResearchReportModal Component", () => {
  it("renders trigger button and opens modal when clicked", () => {
    const company = makeCompany();
    render(<ResearchReportModal company={company} />);

    const triggerBtn = screen.getByRole("button", { name: /4-Page PDF Teardown/i });
    expect(triggerBtn).toBeInTheDocument();

    fireEvent.click(triggerBtn);

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText(/Institutional Research Teardown/i)).toBeInTheDocument();
    expect(screen.getByText(/1\. Executive Overview & Valuation Multiples/i)).toBeInTheDocument();
  });

  it("navigates between the 4 analytical pages via page tabs", () => {
    const company = makeCompany();
    render(<ResearchReportModal company={company} />);

    fireEvent.click(screen.getByRole("button", { name: /4-Page PDF Teardown/i }));

    // Navigate to Page 2
    const page2Tab = screen.getByRole("button", { name: /Page 2: Financials & DuPont/i });
    fireEvent.click(page2Tab);
    expect(screen.getByText(/2\. 10-Year Financial Statements & DuPont ROE/i)).toBeInTheDocument();

    // Navigate to Page 3
    const page3Tab = screen.getByRole("button", { name: /Page 3: Shareholding & Smart Money/i });
    fireEvent.click(page3Tab);
    expect(screen.getByText(/3\. Shareholding Distribution & Smart Money Tracking/i)).toBeInTheDocument();

    // Navigate to Page 4
    const page4Tab = screen.getByRole("button", { name: /Page 4: Forensics & Peers/i });
    fireEvent.click(page4Tab);
    expect(screen.getByText(/4\. Forensic Quality Scorecard & Peer Matrix/i)).toBeInTheDocument();
    expect(screen.getByText(/Mandatory SEBI Research & Regulatory Disclosures/i)).toBeInTheDocument();
  });

  it("triggers window.print when Print / Save PDF button is clicked", () => {
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});
    const company = makeCompany();

    render(<ResearchReportModal company={company} />);

    fireEvent.click(screen.getByRole("button", { name: /4-Page PDF Teardown/i }));

    const printBtn = screen.getByRole("button", { name: /Print \/ Save PDF/i });
    fireEvent.click(printBtn);

    expect(printSpy).toHaveBeenCalled();
    printSpy.mockRestore();
  });
});
