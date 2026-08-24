import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { KeyMetricsHeader } from "../KeyMetricsHeader";
import { SessionProvider } from "../SessionProvider";
import type { KeyMetric } from "@/lib/types";

const mocks = vi.hoisted(() => ({
  fetchCurrentUser: vi.fn(),
  fetchKeyMetricsPreference: vi.fn(),
  fetchCompanyDetailClient: vi.fn(),
  updateKeyMetricsPreference: vi.fn(),
  resetKeyMetricsPreference: vi.fn(),
}));

vi.mock("@/lib/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/session")>();
  return { ...actual, ...mocks };
});

vi.mock("@/lib/subscription", () => ({
  useSubscription: () => ({ isPro: true, tier: "pro", loading: false }),
}));

const USER = {
  id: "1",
  email: "a@example.com",
  is_active: true,
  email_verified: true,
  is_admin: false,
  created_at: "2026-08-01T00:00:00Z",
};

const DEFAULT_KEY_METRICS: KeyMetric[] = [
  { metric: "market_cap", display_name: "Market Cap", unit: "₹ cr", value: 879683.71 },
  { metric: "roe", display_name: "ROE", unit: "%", value: 45.89 },
];

const AVAILABLE = [
  { metric: "market_cap", display_name: "Market Cap", unit: "₹ cr", category: "valuation" },
  { metric: "pe", display_name: "P/E", unit: "x", category: "valuation" },
  { metric: "roe", display_name: "ROE", unit: "%", category: "fundamental" },
  { metric: "roce", display_name: "ROCE", unit: "%", category: "fundamental" },
];

function renderHeader() {
  return render(
    <SessionProvider>
      <KeyMetricsHeader symbol="TCS" initialKeyMetrics={DEFAULT_KEY_METRICS} />
    </SessionProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("KeyMetricsHeader", () => {
  it("renders the SSR-provided default tiles for a signed-out visitor, with no Edit link", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(null);
    renderHeader();
    expect(await screen.findByText("Market Cap")).toBeInTheDocument();
    expect(screen.getByText("8,79,683.71 ₹ cr")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /edit/i })).not.toBeInTheDocument();
  });

  it("renders an em-dash for a metric with no real value, rather than a zero", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(null);
    render(
      <SessionProvider>
        <KeyMetricsHeader
          symbol="TCS"
          initialKeyMetrics={[
            { metric: "roe", display_name: "ROE", unit: "%", value: null },
          ]}
        />
      </SessionProvider>,
    );
    expect(await screen.findByText("—")).toBeInTheDocument();
  });

  it("shows Edit but not Reset for a signed-in visitor using the default set", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    mocks.fetchKeyMetricsPreference.mockResolvedValue({
      selected: ["market_cap", "roe"],
      is_default: true,
      default: ["market_cap", "roe"],
      available: AVAILABLE,
    });
    renderHeader();
    expect(await screen.findByRole("button", { name: /edit/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /reset to default/i })).not.toBeInTheDocument();
  });

  it("fetches the personalised selection client-side when the account has customised", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    mocks.fetchKeyMetricsPreference.mockResolvedValue({
      selected: ["pe"],
      is_default: false,
      default: ["market_cap", "roe"],
      available: AVAILABLE,
    });
    mocks.fetchCompanyDetailClient.mockResolvedValue({
      key_metrics: [{ metric: "pe", display_name: "P/E", unit: "x", value: 17.45 }],
    });
    renderHeader();
    expect(await screen.findByText("P/E")).toBeInTheDocument();
    expect(screen.getByText("17.45 x")).toBeInTheDocument();
    // The SSR default tile must not still be showing alongside it.
    expect(screen.queryByText("Market Cap")).not.toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /reset to default/i })).toBeInTheDocument();
  });

  it("never fetches company detail client-side for a visitor on the default set", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    mocks.fetchKeyMetricsPreference.mockResolvedValue({
      selected: ["market_cap", "roe"],
      is_default: true,
      default: ["market_cap", "roe"],
      available: AVAILABLE,
    });
    renderHeader();
    await screen.findByRole("button", { name: /edit/i });
    expect(mocks.fetchCompanyDetailClient).not.toHaveBeenCalled();
  });

  it("opens a picker grouped by category, and saves a new selection", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    mocks.fetchKeyMetricsPreference.mockResolvedValue({
      selected: ["market_cap", "roe"],
      is_default: true,
      default: ["market_cap", "roe"],
      available: AVAILABLE,
    });
    mocks.updateKeyMetricsPreference.mockResolvedValue({
      selected: ["pe", "roce"],
      is_default: false,
    });
    renderHeader();

    fireEvent.click(await screen.findByRole("button", { name: /edit/i }));
    expect(screen.getByText("Valuation")).toBeInTheDocument();
    expect(screen.getByText("Fundamental")).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("P/E"));
    fireEvent.click(screen.getByRole("button", { name: /save/i }));

    await waitFor(() =>
      expect(mocks.updateKeyMetricsPreference).toHaveBeenCalledWith(
        expect.arrayContaining(["market_cap", "roe", "pe"]),
      ),
    );
  });

  it("disables Save when every metric is deselected", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    mocks.fetchKeyMetricsPreference.mockResolvedValue({
      selected: ["market_cap"],
      is_default: true,
      default: ["market_cap"],
      available: AVAILABLE,
    });
    renderHeader();

    fireEvent.click(await screen.findByRole("button", { name: /edit/i }));
    fireEvent.click(screen.getByLabelText("Market Cap"));
    expect(screen.getByRole("button", { name: /save/i })).toBeDisabled();
  });

  it("resets a customised selection back to the platform default", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    mocks.fetchKeyMetricsPreference.mockResolvedValue({
      selected: ["pe"],
      is_default: false,
      default: ["market_cap", "roe"],
      available: AVAILABLE,
    });
    mocks.fetchCompanyDetailClient.mockResolvedValue({
      key_metrics: [{ metric: "pe", display_name: "P/E", unit: "x", value: 17.45 }],
    });
    mocks.resetKeyMetricsPreference.mockResolvedValue({
      selected: ["market_cap", "roe"],
      is_default: true,
    });
    renderHeader();

    fireEvent.click(await screen.findByRole("button", { name: /reset to default/i }));
    await waitFor(() => expect(mocks.resetKeyMetricsPreference).toHaveBeenCalled());
  });

  it("never renders a composite score or buy/sell/hold language", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(null);
    renderHeader();
    await screen.findByText("Market Cap");
    const body = document.body.textContent ?? "";
    expect(body).not.toMatch(/\b(buy|sell|score|rating|recommend)\b/i);
  });
});
