import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { PeerComparison } from "../PeerComparison";
import { makePeer } from "@/test/fixtures";

describe("PeerComparison", () => {
  it("renders each peer's name, symbol and multiples", () => {
    render(<PeerComparison peers={[makePeer()]} sector="Information Technology" />);
    expect(screen.getByText("ZQ Peer Industries")).toBeInTheDocument();
    expect(screen.getByText("ZQPEER")).toBeInTheDocument();
    expect(screen.getByText("₹8,40,000.00 Cr")).toBeInTheDocument();
    expect(screen.getByText("24.10")).toBeInTheDocument();
    expect(screen.getByText("9.80")).toBeInTheDocument();
  });

  it("links each peer to its own company page", () => {
    render(<PeerComparison peers={[makePeer()]} sector="Information Technology" />);
    expect(screen.getByRole("link", { name: "ZQ Peer Industries" })).toHaveAttribute(
      "href",
      "/company/ZQPEER",
    );
  });

  it("preserves the backend's market-cap ordering rather than re-sorting", () => {
    render(
      <PeerComparison
        peers={[
          makePeer({ symbol: "ZQBIG", name: "ZQ Big", market_cap: 9e12 }),
          makePeer({ symbol: "ZQMID", name: "ZQ Mid", market_cap: 4e12 }),
          makePeer({ symbol: "ZQNONE", name: "ZQ Unknown", market_cap: null }),
        ]}
        sector="Information Technology"
      />,
    );
    const rows = screen.getAllByRole("row").slice(1); // drop the header row
    expect(within(rows[0]).getByText("ZQ Big")).toBeInTheDocument();
    expect(within(rows[1]).getByText("ZQ Mid")).toBeInTheDocument();
    expect(within(rows[2]).getByText("ZQ Unknown")).toBeInTheDocument();
  });

  it("renders an absent multiple as an em-dash, not a zero", () => {
    render(<PeerComparison peers={[makePeer({ pe: null })]} sector="IT" />);
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.queryByText("0.00")).not.toBeInTheDocument();
  });

  it("states the limits of sector-based peer selection", () => {
    render(<PeerComparison peers={[makePeer()]} sector="Information Technology" />);
    expect(
      screen.getByText(/doesn't always describe what a company actually competes in/i),
    ).toBeInTheDocument();
  });

  it("explains an empty peer set by naming the sector", () => {
    render(<PeerComparison peers={[]} sector="Diversified" />);
    expect(
      screen.getByText(/no other nifty 100 company is listed under diversified/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("distinguishes a missing sector from an empty sector", () => {
    render(<PeerComparison peers={[]} sector={null} />);
    expect(screen.getByText(/no sector is recorded/i)).toBeInTheDocument();
  });
});
