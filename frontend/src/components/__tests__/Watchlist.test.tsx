import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";

import { WatchlistDigest } from "../WatchlistDigest";
import { WatchlistTable } from "../WatchlistTable";
import type { WatchlistDigest as Digest, WatchlistRow } from "@/lib/types";

function row(overrides: Partial<WatchlistRow> = {}): WatchlistRow {
  return {
    id: 1,
    symbol: "ZQA",
    name: "ZQ Alpha Ltd",
    sector: "IT",
    day_change_pct: 2.5,
    data_available: true,
    close: 110,
    pe: 22.5,
    roe: 18,
    market_cap: 1.0e12,
    rsi_14: 61,
    sma_50: 105,
    sma_200: 95,
    ...overrides,
  };
}

function digest(overrides: Partial<Digest> = {}): Digest {
  return {
    window_days: 7,
    since: "2026-07-28",
    moves: [],
    news: [],
    upcoming_actions: [],
    empty_reason: null,
    disclaimer: "Informational only.",
    ...overrides,
  };
}

describe("WatchlistTable", () => {
  it("keeps an unpriced company on the list instead of dropping it", () => {
    // The person added it themselves. Vanishing without explanation is
    // worse than showing it as unknown.
    render(
      <WatchlistTable
        items={[
          row(),
          row({ id: 2, symbol: "ZQB", name: null, data_available: false, close: null }),
        ]}
      />,
    );
    expect(screen.getByText("ZQB")).toBeInTheDocument();
    expect(screen.getByText(/no data in the latest snapshot/i)).toBeInTheDocument();
  });

  it("renders an absent number as an em-dash, never as zero", () => {
    render(<WatchlistTable items={[row({ pe: null, roe: null })]} />);
    // Two em-dashes for the two absent metrics; a zero would claim a
    // real measurement that doesn't exist.
    expect(screen.getAllByText("—").length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText("0.0")).not.toBeInTheDocument();
  });

  it("distinguishes an unknown day change from a flat one", () => {
    render(
      <WatchlistTable
        items={[
          row({ id: 1, symbol: "ZQFLAT", day_change_pct: 0 }),
          row({ id: 2, symbol: "ZQUNKNOWN", day_change_pct: null }),
        ]}
      />,
    );
    // Delta announces a real zero as "unchanged"; the unknown row has no
    // Delta at all.
    expect(screen.getByLabelText(/unchanged/i)).toBeInTheDocument();
  });

  it("names each remove button after its company", () => {
    // A column of identical "Remove" buttons tells a screen-reader user
    // nothing about which row they're on.
    render(<WatchlistTable items={[row()]} onRemove={vi.fn()} />);
    expect(
      screen.getByRole("button", { name: /remove ZQ Alpha Ltd from your watchlist/i }),
    ).toBeInTheDocument();
  });

  it("reports which company was removed, not a row index", () => {
    const onRemove = vi.fn((_symbol: string) => {});
    render(
      <WatchlistTable
        items={[row(), row({ id: 2, symbol: "ZQB", name: "ZQ Beta" })]}
        onRemove={onRemove}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /remove ZQ Beta/i }));
    expect(onRemove).toHaveBeenCalledWith("ZQB");
  });
});

describe("WatchlistDigest", () => {
  it("says something different for an empty list than for a quiet week", () => {
    // A single generic empty state would make a working feature look
    // broken.
    const { rerender } = render(
      <WatchlistDigest digest={digest({ empty_reason: "no_watchlist" })} />,
    );
    expect(screen.getByText(/add a company to your watchlist/i)).toBeInTheDocument();

    rerender(<WatchlistDigest digest={digest({ empty_reason: "nothing_changed" })} />);
    expect(screen.getByText(/nothing changed across your watchlist/i)).toBeInTheDocument();
  });

  it("preserves the backend's order rather than ranking by magnitude", () => {
    // The service deliberately reports in symbol order, not by biggest
    // mover. Re-sorting here would reintroduce the engagement mechanic
    // the service was written to avoid.
    render(
      <WatchlistDigest
        digest={
          digest({
            moves: [
              {
                symbol: "ZQA",
                from_close: 100,
                to_close: 101,
                from_date: "2026-07-29",
                to_date: "2026-08-03",
                change_pct: 1,
              },
              {
                symbol: "ZQB",
                from_close: 100,
                to_close: 140,
                from_date: "2026-07-29",
                to_date: "2026-08-03",
                change_pct: 40,
              },
            ],
          }) as Digest
        }
      />,
    );
    const items = screen.getAllByRole("listitem");
    // The 40% mover stays second because that's the order it arrived in.
    expect(within(items[0]).getByText("ZQA")).toBeInTheDocument();
    expect(within(items[1]).getByText("ZQB")).toBeInTheDocument();
  });

  it("shows no counts or badges anywhere", () => {
    const { container } = render(
      <WatchlistDigest
        digest={digest({
          moves: [
            {
              symbol: "ZQA",
              from_close: 100,
              to_close: 110,
              from_date: "2026-07-29",
              to_date: "2026-08-03",
              change_pct: 10,
            },
          ],
        })}
      />,
    );
    // No "3 new", no "(2)" -- nothing that accumulates into a nudge.
    expect(container.textContent).not.toMatch(/\b\d+ new\b/i);
    expect(container.textContent).not.toMatch(/unread/i);
  });

  it("opens third-party news without leaking the referring URL", () => {
    render(
      <WatchlistDigest
        digest={digest({
          news: [
            {
              symbol: "ZQA",
              title: "ZQ Alpha wins order",
              published_at: "2026-08-02T09:00:00Z",
              source_name: "ZQ Wire",
              source_url: "https://example.com/zqa",
            },
          ],
        })}
      />,
    );
    const link = screen.getByRole("link", { name: /ZQ Alpha wins order/i });
    expect(link).toHaveAttribute("rel", expect.stringContaining("noreferrer"));
    expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"));
  });
});
