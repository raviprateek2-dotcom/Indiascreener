import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CasAutoImporter } from "../CasAutoImporter";
import * as session from "@/lib/session";

describe("CasAutoImporter Component", () => {
  it("renders upload dropzone with privacy assurance badge and sample demo triggers", () => {
    render(<CasAutoImporter onImportComplete={vi.fn()} />);

    expect(screen.getByTestId("cas-auto-importer")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /1-Click CAMS & CDSL CAS Auto-Importer/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/100% Client-Side Privacy/i)).toBeInTheDocument();
    expect(screen.getByText(/CDSL Demat Sample/i)).toBeInTheDocument();
  });

  it("loads CDSL Demat sample statement on 1-click button click and displays reconciliation studio", () => {
    render(<CasAutoImporter onImportComplete={vi.fn()} />);

    const sampleBtn = screen.getByRole("button", { name: /CDSL Demat Sample/i });
    fireEvent.click(sampleBtn);

    // Studio should be visible
    expect(screen.getByText(/CDSL Demat Holding Statement/i)).toBeInTheDocument();
    expect(screen.getByText(/Invested Capital/i)).toBeInTheDocument();
    expect(screen.getByText(/Est. Current Value/i)).toBeInTheDocument();
    expect(screen.getByText("RELIANCE")).toBeInTheDocument();
    expect(screen.getByText("TCS")).toBeInTheDocument();
  });

  it("allows filtering transactions by asset class", () => {
    render(<CasAutoImporter onImportComplete={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: /CDSL Demat Sample/i }));

    // Filter to ETFs & Index
    const etfTab = screen.getByRole("button", { name: /ETFs & Index/i });
    fireEvent.click(etfTab);

    expect(screen.getByText("NIFTYBEES")).toBeInTheDocument();
    expect(screen.queryByText("RELIANCE")).not.toBeInTheDocument();
  });

  it("commits selected transactions to the portfolio ledger", async () => {
    const importSpy = vi.spyOn(session, "importTransactionsCsv").mockResolvedValue({
      imported: 6,
      errors: [],
    });

    const onComplete = vi.fn();
    render(<CasAutoImporter onImportComplete={onComplete} />);

    fireEvent.click(screen.getByRole("button", { name: /CDSL Demat Sample/i }));

    const commitBtn = screen.getByRole("button", { name: /Commit 6 Transactions/i });
    fireEvent.click(commitBtn);

    await waitFor(() => {
      expect(importSpy).toHaveBeenCalled();
    });
  });
});
