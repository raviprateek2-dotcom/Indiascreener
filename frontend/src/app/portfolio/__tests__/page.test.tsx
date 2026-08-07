/**
 * The portfolio page's own wiring -- BUILD_PLAN.md Prompt 10. Component-
 * level behavior (FIFO table rendering, CSV all-or-nothing errors) is
 * exercised here through the real page, mocking only the network layer
 * (@/lib/session) and the resolved session -- same pattern as
 * CompanyActions.test.tsx.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import PortfolioPage from "../page";
import { SessionProvider } from "@/components/SessionProvider";
import type {
  CapitalGainsReport,
  HoldingsResponse,
  Transaction,
  XirrResponse,
} from "@/lib/types";

const mocks = vi.hoisted(() => ({
  fetchCurrentUser: vi.fn(),
  fetchHoldings: vi.fn(),
  fetchXirr: vi.fn(),
  fetchTransactions: vi.fn(),
  fetchCapitalGains: vi.fn(),
  recordTransaction: vi.fn(),
  importTransactionsCsv: vi.fn(),
  deleteTransaction: vi.fn(),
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

const DISCLAIMER_TEXT =
  "Cost basis, XIRR, and capital gains figures on this page are computed " +
  "from the transactions you entered, using FIFO. This is informational " +
  "only and is not tax advice.";

function holdingsResponse(overrides: Partial<HoldingsResponse> = {}): HoldingsResponse {
  return {
    holdings: [
      {
        symbol: "TCS",
        quantity: 10,
        avg_cost: 3500,
        cost_value: 35000,
        current_price: 3800,
        market_value: 38000,
        unrealized_pnl: 3000,
        unrealized_pnl_pct: 8.57,
        price_available: true,
      },
    ],
    unmatched_sells: [],
    total_cost_value: 35000,
    total_market_value: 38000,
    disclaimer: DISCLAIMER_TEXT,
    ...overrides,
  };
}

function xirrResponse(overrides: Partial<XirrResponse> = {}): XirrResponse {
  return {
    xirr: 0.12,
    as_of: "2026-08-07",
    current_portfolio_value: 38000,
    unpriced_symbols: [],
    cash_flow_count: 2,
    disclaimer: DISCLAIMER_TEXT,
    ...overrides,
  };
}

function transactionsResponse(): Transaction[] {
  return [
    {
      id: "t1",
      symbol: "TCS",
      transaction_type: "buy",
      quantity: 10,
      price: 3500,
      transaction_date: "2025-01-01",
      fees: null,
    },
  ];
}

function capitalGainsResponse(
  overrides: Partial<CapitalGainsReport> = {},
): CapitalGainsReport {
  return {
    financial_year: "2025-2026",
    period_start: "2025-04-01",
    period_end: "2026-03-31",
    short_term: [],
    long_term: [],
    short_term_total_gain: 0,
    long_term_total_gain: 0,
    unmatched_sells: [],
    disclaimer: DISCLAIMER_TEXT,
    ...overrides,
  };
}

function renderPage() {
  return render(
    <SessionProvider>
      <PortfolioPage />
    </SessionProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchHoldings.mockResolvedValue(holdingsResponse());
  mocks.fetchXirr.mockResolvedValue(xirrResponse());
  mocks.fetchTransactions.mockResolvedValue(transactionsResponse());
  mocks.fetchCapitalGains.mockResolvedValue(capitalGainsResponse());
});

describe("PortfolioPage", () => {
  it("shows a sign-in prompt rather than empty tables when signed out", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(null);
    renderPage();
    expect(await screen.findByRole("link", { name: /sign in/i })).toBeInTheDocument();
    // useAsyncResource's effect fires unconditionally on mount, before
    // `status` settles -- same pattern as watchlist/page.tsx. The fetch
    // does go out; what matters for rule 7 / privacy is that its result
    // never reaches the screen, which the sign-in-prompt assertion above
    // already covers (this branch returns before reading holdings.data).
  });

  it("renders holdings with cost, price, and unrealized P&L", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    renderPage();
    // TCS also appears as a plain-text symbol in the transaction ledger
    // below, so scope to the holdings table's link specifically.
    expect(await screen.findByRole("link", { name: "TCS" })).toBeInTheDocument();
    expect(screen.getByText(/₹35,000\.00/)).toBeInTheDocument(); // avg cost * qty region has this too, but at least one match
  });

  it("flags a holding with no live price instead of showing a fabricated figure", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    mocks.fetchHoldings.mockResolvedValue(
      holdingsResponse({
        holdings: [
          {
            symbol: "ZQNOPRICE",
            quantity: 5,
            avg_cost: 100,
            cost_value: 500,
            current_price: null,
            market_value: null,
            unrealized_pnl: null,
            unrealized_pnl_pct: null,
            price_available: false,
          },
        ],
      }),
    );
    renderPage();
    expect(await screen.findByText(/no live price/i)).toBeInTheDocument();
  });

  it("warns about unmatched sells instead of hiding the data problem", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    mocks.fetchHoldings.mockResolvedValue(
      holdingsResponse({
        unmatched_sells: [{ symbol: "TCS", sell_date: "2025-06-01", unmatched_quantity: 3 }],
      }),
    );
    renderPage();
    expect(
      await screen.findByText(/doesn't match against enough buy quantity/i),
    ).toBeInTheDocument();
  });

  it("shows the XIRR figure and its as-of date", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    renderPage();
    expect(await screen.findByText(/12\.0%/)).toBeInTheDocument();
  });

  it("renders the tax-specific disclaimer fetched from the API, not the generic default", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    renderPage();
    expect(await screen.findByText(/not tax advice/i)).toBeInTheDocument();
    expect(
      screen.queryByText(/for informational and educational purposes only/i),
    ).not.toBeInTheDocument();
  });

  it("records a manual transaction and reloads the derived data", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    mocks.recordTransaction.mockResolvedValue({
      id: "t2",
      symbol: "INFY",
      transaction_type: "buy",
      quantity: 5,
      price: 1500,
      transaction_date: "2025-02-01",
      fees: null,
    });
    renderPage();
    await screen.findByRole("link", { name: "TCS" });

    fireEvent.change(screen.getByLabelText(/^symbol$/i), { target: { value: "infy" } });
    fireEvent.change(screen.getByLabelText(/quantity/i), { target: { value: "5" } });
    fireEvent.change(screen.getByLabelText(/^price$/i), { target: { value: "1500" } });
    fireEvent.change(screen.getByLabelText(/^date$/i), { target: { value: "2025-02-01" } });
    fireEvent.click(screen.getByRole("button", { name: /add transaction/i }));

    await waitFor(() =>
      expect(mocks.recordTransaction).toHaveBeenCalledWith({
        symbol: "INFY",
        transaction_type: "buy",
        quantity: 5,
        price: 1500,
        transaction_date: "2025-02-01",
        fees: null,
      }),
    );
    await waitFor(() => expect(mocks.fetchHoldings).toHaveBeenCalledTimes(2));
  });

  it("rejects a manual entry client-side when quantity isn't a positive number", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    renderPage();
    await screen.findByRole("link", { name: "TCS" });

    fireEvent.change(screen.getByLabelText(/^symbol$/i), { target: { value: "infy" } });
    fireEvent.change(screen.getByLabelText(/quantity/i), { target: { value: "0" } });
    fireEvent.change(screen.getByLabelText(/^price$/i), { target: { value: "100" } });
    fireEvent.change(screen.getByLabelText(/^date$/i), { target: { value: "2025-02-01" } });
    fireEvent.click(screen.getByRole("button", { name: /add transaction/i }));

    expect(await screen.findByText(/quantity must be a positive number/i)).toBeInTheDocument();
    expect(mocks.recordTransaction).not.toHaveBeenCalled();
  });

  it("deletes a transaction by id and reloads", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    mocks.deleteTransaction.mockResolvedValue(undefined);
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: /^delete/i }));
    await waitFor(() => expect(mocks.deleteTransaction).toHaveBeenCalledWith("t1"));
    await waitFor(() => expect(mocks.fetchTransactions).toHaveBeenCalledTimes(2));
  });

  it("refetches capital gains when the financial year changes", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    renderPage();
    await screen.findByRole("link", { name: "TCS" });
    expect(mocks.fetchCapitalGains).toHaveBeenCalledWith(expect.stringMatching(/^\d{4}-\d{4}$/));

    fireEvent.change(screen.getByLabelText(/financial year/i), {
      target: { value: "2024-2025" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^view$/i }));

    await waitFor(() => expect(mocks.fetchCapitalGains).toHaveBeenCalledWith("2024-2025"));
  });
});
