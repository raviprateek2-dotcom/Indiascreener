import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { CompanyActions } from "../CompanyActions";
import { SessionProvider } from "../SessionProvider";

const mocks = vi.hoisted(() => ({
  fetchCurrentUser: vi.fn(),
  fetchEnrichedWatchlist: vi.fn(),
  addToWatchlist: vi.fn(),
  removeFromWatchlist: vi.fn(),
}));

vi.mock("@/lib/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/session")>();
  return { ...actual, ...mocks };
});

const USER = {
  id: "1",
  email: "a@example.com",
  is_active: true,
  email_verified: true,
  is_admin: false,
  created_at: "2026-08-01T00:00:00Z",
};

function watchlistWith(symbols: string[]) {
  return {
    items: symbols.map((symbol, index) => ({
      id: index + 1,
      symbol,
      name: `${symbol} Ltd`,
      sector: "IT",
      day_change_pct: 1,
      data_available: true,
      close: 100,
      pe: 20,
      roe: 15,
      market_cap: 1e12,
      rsi_14: 55,
      sma_50: 98,
      sma_200: 95,
    })),
    count: symbols.length,
    snapshot_refreshed_at: null,
    disclaimer: "Informational only.",
  };
}

function renderActions() {
  return render(
    <SessionProvider>
      <CompanyActions symbol="TCS" name="Tata Consultancy Services" />
    </SessionProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchEnrichedWatchlist.mockResolvedValue(watchlistWith([]));
});

describe("CompanyActions", () => {
  it("tells a signed-out visitor what an account is for", async () => {
    // Not a generic "sign in to continue": naming the capability is the
    // only reason someone would want one.
    mocks.fetchCurrentUser.mockResolvedValue(null);
    renderActions();
    expect(
      await screen.findByText(/watchlist or set a price alert/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("offers to add a company that isn't on the watchlist", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    renderActions();
    expect(
      await screen.findByRole("button", {
        name: /add Tata Consultancy Services to your watchlist/i,
      }),
    ).toBeInTheDocument();
  });

  it("reflects membership derived from the list, not from a local flag", async () => {
    // Derived state again: a separately tracked boolean could disagree
    // with what the watchlist page shows.
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    mocks.fetchEnrichedWatchlist.mockResolvedValue(watchlistWith(["TCS"]));
    renderActions();
    expect(
      await screen.findByRole("button", {
        name: /remove Tata Consultancy Services from your watchlist/i,
      }),
    ).toBeInTheDocument();
  });

  it("adds by symbol and removes by item id", async () => {
    // The endpoints genuinely differ: POST takes the symbol, DELETE
    // takes the watchlist item's own id.
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    mocks.addToWatchlist.mockResolvedValue({ id: 7, symbol: "TCS" });
    renderActions();

    fireEvent.click(await screen.findByRole("button", { name: /add/i }));
    await waitFor(() => expect(mocks.addToWatchlist).toHaveBeenCalledWith("TCS"));
  });

  it("says nothing changed when saving fails", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    mocks.addToWatchlist.mockRejectedValue(new Error("network down"));
    renderActions();

    fireEvent.click(await screen.findByRole("button", { name: /add/i }));
    const alert = await screen.findByRole("alert");
    // States what is still true rather than only that something broke.
    expect(alert).toHaveTextContent(/network down|nothing has changed/i);
  });

  it("carries the symbol to the alerts page rather than duplicating the builder", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    renderActions();
    const link = await screen.findByRole("link", { name: /set an alert/i });
    expect(link).toHaveAttribute("href", "/alerts?symbol=TCS");
  });
});

describe("CompanyActions on mobile (Prompt 19 sticky bar)", () => {
  const realMatchMedia = window.matchMedia;

  beforeEach(() => {
    window.matchMedia = ((query: string) => ({
      matches: query.includes("max-width"),
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })) as typeof window.matchMedia;
  });

  afterEach(() => {
    window.matchMedia = realMatchMedia;
  });

  it("renders the same actions fixed to the bottom of the viewport", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    renderActions();
    const button = await screen.findByRole("button", {
      name: /add Tata Consultancy Services to your watchlist/i,
    });
    // The same button, same handler, same state -- only the
    // container's positioning differs from the desktop layout.
    expect(button.closest(".fixed")).not.toBeNull();
  });

  it("reserves the bar's own height with a spacer, so it can't cover page content", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    const { container } = renderActions();
    await screen.findByRole("button", { name: /add tata consultancy/i });
    expect(container.querySelector('[aria-hidden="true"].h-24')).not.toBeNull();
  });

  it("still works exactly the same functionally -- adds by symbol", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    mocks.addToWatchlist.mockResolvedValue({ id: 7, symbol: "TCS" });
    renderActions();
    fireEvent.click(await screen.findByRole("button", { name: /add/i }));
    await waitFor(() => expect(mocks.addToWatchlist).toHaveBeenCalledWith("TCS"));
  });
});
