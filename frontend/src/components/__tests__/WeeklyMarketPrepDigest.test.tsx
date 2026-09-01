import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { WeeklyMarketPrepDigest } from "../WeeklyMarketPrepDigest";

describe("WeeklyMarketPrepDigest Component", () => {
  it("renders digest header, macro pulse, watchlist, earnings, and insider radar", () => {
    render(<WeeklyMarketPrepDigest />);

    expect(screen.getByText("Sunday Market Prep Digest")).toBeInTheDocument();
    expect(screen.getByText(/Market Regime & Macro Pulse/i)).toBeInTheDocument();
    expect(screen.getByText("Nifty 50")).toBeInTheDocument();
    expect(screen.getByText("India VIX")).toBeInTheDocument();
    expect(screen.getByText(/Curated Setups for the Coming Week/i)).toBeInTheDocument();
    expect(screen.getByText(/Upcoming Earnings Calendar/i)).toBeInTheDocument();
    expect(screen.getByText(/Promoter & Insider Trading Radar/i)).toBeInTheDocument();
  });

  it("filters watchlist cards when switching category tabs", () => {
    render(<WeeklyMarketPrepDigest />);

    const breakoutTab = screen.getByText("Breakouts");
    fireEvent.click(breakoutTab);

    expect(screen.getByText("BEL")).toBeInTheDocument();
    expect(screen.getByText("TRENT")).toBeInTheDocument();

    const smartMoneyTab = screen.getByText("Smart Money");
    fireEvent.click(smartMoneyTab);

    expect(screen.getAllByText("TATACHEM").length).toBeGreaterThanOrEqual(1);
  });

  it("triggers 1-click copy for Telegram and WhatsApp digest text", async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: {
        writeText: writeTextMock,
      },
    });

    render(<WeeklyMarketPrepDigest />);

    const copyTgBtn = screen.getByText("Copy Telegram Text");
    fireEvent.click(copyTgBtn);

    expect(writeTextMock).toHaveBeenCalled();
    expect(await screen.findByText("Copied Telegram Text!")).toBeInTheDocument();

    const copyWaBtn = screen.getByText("Copy WhatsApp Text");
    fireEvent.click(copyWaBtn);

    expect(writeTextMock).toHaveBeenCalledTimes(2);
    expect(await screen.findByText("Copied WhatsApp Text!")).toBeInTheDocument();
  });

  it("triggers print dialog when print button is clicked", () => {
    const printMock = vi.fn();
    window.print = printMock;

    render(<WeeklyMarketPrepDigest />);

    const printBtn = screen.getByText("Print / Save PDF");
    fireEvent.click(printBtn);

    expect(printMock).toHaveBeenCalled();
  });
});
