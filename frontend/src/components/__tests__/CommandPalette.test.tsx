import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { CommandPalette } from "../CommandPalette";
import { SessionProvider } from "../SessionProvider";
import { ThemeProvider } from "../ThemeProvider";
import { WorkspaceTabsProvider } from "../workspace/WorkspaceTabsContext";

const mocks = vi.hoisted(() => ({
  fetchCurrentUser: vi.fn(),
  fetchCompanyList: vi.fn(),
  fetchScreenerPresets: vi.fn(),
  fetchDiscoverFeed: vi.fn(),
  push: vi.fn(),
}));

vi.mock("@/lib/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/session")>();
  return {
    ...actual,
    fetchCurrentUser: mocks.fetchCurrentUser,
    fetchCompanyList: mocks.fetchCompanyList,
    fetchScreenerPresets: mocks.fetchScreenerPresets,
    fetchDiscoverFeed: mocks.fetchDiscoverFeed,
  };
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

const COMPANIES = [
  { symbol: "TCS", name: "Tata Consultancy Services Ltd.", industry: "Information Technology" },
  { symbol: "INFY", name: "Infosys Ltd.", industry: "Information Technology" },
];

function renderPalette() {
  return render(
    <ThemeProvider>
      <SessionProvider>
        <WorkspaceTabsProvider>
          <CommandPalette />
        </WorkspaceTabsProvider>
      </SessionProvider>
    </ThemeProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  mocks.fetchCurrentUser.mockResolvedValue(null);
  mocks.fetchCompanyList.mockResolvedValue({ companies: COMPANIES });
  mocks.fetchScreenerPresets.mockResolvedValue([
    { slug: "high-roe", name: "High ROE", description: "d", type: "fundamental", query: {} },
  ]);
  mocks.fetchDiscoverFeed.mockResolvedValue([]);
});

describe("CommandPalette", () => {
  it("opens on trigger click and lazily loads stocks and screens", async () => {
    renderPalette();
    fireEvent.click(screen.getByRole("button", { name: /open command palette/i }));

    expect(await screen.findByText("Tata Consultancy Services Ltd.")).toBeInTheDocument();
    expect(await screen.findByText("High ROE")).toBeInTheDocument();
    expect(mocks.fetchCompanyList).toHaveBeenCalledTimes(1);
  });

  it("does not fetch stocks/screens until the palette is actually opened", () => {
    renderPalette();
    expect(mocks.fetchCompanyList).not.toHaveBeenCalled();
    expect(mocks.fetchScreenerPresets).not.toHaveBeenCalled();
  });

  it("opens globally on Cmd+K without the trigger button", async () => {
    renderPalette();
    fireEvent.keyDown(document, { key: "k", metaKey: true });
    expect(await screen.findByPlaceholderText(/search stocks, screens, pages/i)).toBeInTheDocument();
  });

  it("navigates to a stock's page and records it as a recent search", async () => {
    renderPalette();
    fireEvent.click(screen.getByRole("button", { name: /open command palette/i }));
    const item = await screen.findByText("Tata Consultancy Services Ltd.");
    fireEvent.click(item);

    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/stocks/TCS-tata-consultancy-services-ltd"));
    const stored = JSON.parse(window.localStorage.getItem("thescreener:recent-searches-v2") ?? "[]");
    expect(stored[0]).toMatchObject({ href: "/stocks/TCS-tata-consultancy-services-ltd", label: "Tata Consultancy Services Ltd." });
  });

  it("navigates to a preset screen via the existing share-link URL scheme", async () => {
    renderPalette();
    fireEvent.click(screen.getByRole("button", { name: /open command palette/i }));
    const item = await screen.findByText("High ROE");
    fireEvent.click(item);

    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/screener?share=high-roe"));
  });

  it("shows a Recent group on the next open, from a prior real selection", async () => {
    window.localStorage.setItem(
      "thescreener:recent-searches-v2",
      JSON.stringify([{ label: "Tata Consultancy Services Ltd.", sublabel: "TCS", href: "/stocks/TCS-tata-consultancy-services-ltd" }]),
    );
    renderPalette();
    fireEvent.click(screen.getByRole("button", { name: /open command palette/i }));
    expect(await screen.findByText(/Recent/i)).toBeInTheDocument();
  });

  it("hides private pages (Watchlist, Alerts, Portfolio) when signed out", async () => {
    renderPalette();
    fireEvent.click(screen.getByRole("button", { name: /open command palette/i }));
    await screen.findByText("Screener");
    expect(screen.queryByText("Portfolio")).not.toBeInTheDocument();
    expect(screen.queryByText("Watchlist")).not.toBeInTheDocument();
  });

  it("shows private pages when signed in", async () => {
    mocks.fetchCurrentUser.mockResolvedValue({
      id: "1",
      email: "a@example.com",
      is_active: true,
      email_verified: true,
      is_admin: false,
      created_at: "2026-08-01T00:00:00Z",
    });
    renderPalette();
    fireEvent.click(screen.getByRole("button", { name: /open command palette/i }));
    expect(await screen.findByText("Portfolio")).toBeInTheDocument();
  });

  it("filters real-time as the query changes", async () => {
    renderPalette();
    fireEvent.click(screen.getByRole("button", { name: /open command palette/i }));
    const input = await screen.findByPlaceholderText(/search stocks, screens, pages/i);
    fireEvent.change(input, { target: { value: "Infosys" } });

    await waitFor(() => expect(screen.getByText("Infosys Ltd.")).toBeInTheDocument());
    expect(screen.queryByText("Tata Consultancy Services Ltd.")).not.toBeInTheDocument();
  });

  it("never renders scoring or buy/sell/hold language", async () => {
    renderPalette();
    fireEvent.click(screen.getByRole("button", { name: /open command palette/i }));
    await screen.findByText("Tata Consultancy Services Ltd.");
    const body = document.body.textContent ?? "";
    expect(body).not.toMatch(/\b(buy|sell|score|recommend)\b/i);
  });
});
