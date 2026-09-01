import { describe, expect, it } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PeerDuPontMatrix } from "../PeerDuPontMatrix";
import { makeCompany, makeDuPont, makeAnnual } from "@/test/fixtures";

describe("PeerDuPontMatrix Component", () => {
  it("renders 5-year DuPont matrix header, diagnostic cards, and trend table", () => {
    const company = makeCompany({
      dupont: makeDuPont({
        net_margin_pct: 22.5,
        asset_turnover: 1.4,
        equity_multiplier: 1.6,
        computed_roe: 50.4,
        reported_roe: 46.2,
      }),
      financials: {
        annual: [
          makeAnnual({ fiscal_year: "FY2025", net_margin: 22.5, asset_turnover: 1.4, equity_multiplier: 1.6, roe: 46.2 }),
          makeAnnual({ fiscal_year: "FY2024", net_margin: 21.0, asset_turnover: 1.3, equity_multiplier: 1.5, roe: 40.9 }),
          makeAnnual({ fiscal_year: "FY2023", net_margin: 19.5, asset_turnover: 1.2, equity_multiplier: 1.5, roe: 35.1 }),
        ],
        annual_periods_available: 3,
        quarterly: [],
        quarterly_periods_available: 0,
        basis_available: ["consolidated"],
      },
    });

    render(<PeerDuPontMatrix company={company} />);

    // Header and badges
    expect(screen.getByText("5-Year Peer DuPont ROE Factor Matrix")).toBeInTheDocument();
    expect(screen.getAllByText("Margin Moat").length).toBeGreaterThan(0);

    // Diagnostic cards
    expect(screen.getByText("Latest Implied ROE")).toBeInTheDocument();
    expect(screen.getByText("Primary ROE Driver")).toBeInTheDocument();
    expect(screen.getByText("Financial Leverage Risk")).toBeInTheDocument();

    // Table rows
    expect(screen.getAllByText("FY2025").length).toBeGreaterThan(0);
    expect(screen.getByText("FY2024")).toBeInTheDocument();
    expect(screen.getByText("FY2023")).toBeInTheDocument();
  });

  it("switches to Peer Matrix tab and displays sector peer benchmark table", () => {
    const company = makeCompany({
      peers: [
        { symbol: "INFY", name: "Infosys Ltd", market_cap: 6.5e12, pe: 24.5, ptb: 7.8 },
        { symbol: "WIPRO", name: "Wipro Ltd", market_cap: 2.5e12, pe: 20.1, ptb: 3.2 },
      ],
    });

    render(<PeerDuPontMatrix company={company} />);

    // Click Peer Matrix tab
    const peerTabBtn = screen.getByRole("button", { name: /Peer Matrix/i });
    fireEvent.click(peerTabBtn);

    expect(screen.getByText(/Sector Peer DuPont Benchmark/i)).toBeInTheDocument();
    expect(screen.getByText("INFY")).toBeInTheDocument();
    expect(screen.getByText("WIPRO")).toBeInTheDocument();
  });

  it("toggles the formula explainer guide on help button click", () => {
    const company = makeCompany();
    render(<PeerDuPontMatrix company={company} />);

    const helpBtn = screen.getByLabelText(/Toggle DuPont formula explanation/i);
    fireEvent.click(helpBtn);

    expect(screen.getByText(/The 3-Stage DuPont ROE Identity/i)).toBeInTheDocument();
    expect(screen.getByText(/1\. Net Margin %/i)).toBeInTheDocument();
    expect(screen.getByText(/2\. Asset Turnover/i)).toBeInTheDocument();
    expect(screen.getByText(/3\. Equity Multiplier/i)).toBeInTheDocument();
  });
});
