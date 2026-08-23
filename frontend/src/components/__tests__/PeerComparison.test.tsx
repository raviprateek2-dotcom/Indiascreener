import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { PeerComparison } from "../PeerComparison";
import { makePeer, makePeerPercentile } from "@/test/fixtures";

describe("PeerComparison", () => {
  it("renders each peer's name, symbol and multiples", () => {
    render(
      <PeerComparison peers={[makePeer()]} industry="Information Technology" percentiles={[]} />,
    );
    expect(screen.getByText("ZQ Peer Industries")).toBeInTheDocument();
    expect(screen.getByText("ZQPEER")).toBeInTheDocument();
    expect(screen.getByText("₹8,40,000.00 Cr")).toBeInTheDocument();
    expect(screen.getByText("24.10")).toBeInTheDocument();
    expect(screen.getByText("9.80")).toBeInTheDocument();
  });

  it("links each peer to its own company page", () => {
    render(
      <PeerComparison peers={[makePeer()]} industry="Information Technology" percentiles={[]} />,
    );
    expect(screen.getByRole("link", { name: "ZQ Peer Industries" })).toHaveAttribute(
      "href",
      "/stocks/ZQPEER-zq-peer-industries",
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
        industry="Information Technology"
        percentiles={[]}
      />,
    );
    const rows = screen.getAllByRole("row").slice(1); // drop the header row
    expect(within(rows[0]).getByText("ZQ Big")).toBeInTheDocument();
    expect(within(rows[1]).getByText("ZQ Mid")).toBeInTheDocument();
    expect(within(rows[2]).getByText("ZQ Unknown")).toBeInTheDocument();
  });

  it("renders an absent multiple as an em-dash, not a zero", () => {
    render(
      <PeerComparison peers={[makePeer({ pe: null })]} industry="IT" percentiles={[]} />,
    );
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.queryByText("0.00")).not.toBeInTheDocument();
  });

  it("states the limits of industry-based peer selection", () => {
    render(
      <PeerComparison peers={[makePeer()]} industry="Information Technology" percentiles={[]} />,
    );
    expect(
      screen.getByText(/doesn't always describe what a company actually competes in/i),
    ).toBeInTheDocument();
  });

  it("explains an empty peer set by naming the industry", () => {
    render(<PeerComparison peers={[]} industry="Diversified" percentiles={[]} />);
    expect(
      screen.getByText(/no other company in our universe is listed under diversified/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("distinguishes a missing industry from an empty industry", () => {
    render(<PeerComparison peers={[]} industry={null} percentiles={[]} />);
    expect(screen.getByText(/no industry classification is recorded/i)).toBeInTheDocument();
  });

  it("renders a percentile band per metric with value, median and peer count", () => {
    render(
      <PeerComparison
        peers={[makePeer()]}
        industry="Information Technology"
        percentiles={[makePeerPercentile()]}
      />,
    );
    expect(screen.getByText("ROE")).toBeInTheDocument();
    expect(screen.getByText(/beats 80% of 5 industry peers/i)).toBeInTheDocument();
  });

  it("renders no percentile band section when the list is empty", () => {
    render(
      <PeerComparison peers={[makePeer()]} industry="Information Technology" percentiles={[]} />,
    );
    expect(screen.queryByText(/beats \d+% of/i)).not.toBeInTheDocument();
  });

  it("never renders scoring or buy/sell/hold language alongside percentiles", () => {
    render(
      <PeerComparison
        peers={[makePeer()]}
        industry="Information Technology"
        percentiles={[makePeerPercentile(), makePeerPercentile({ metric: "pe", display_name: "P/E" })]}
      />,
    );
    const body = document.body.textContent ?? "";
    expect(body).not.toMatch(/\b(buy|sell|hold|score|rating)\b/i);
  });
});
