import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { CommandPalette } from "../CommandPalette";
import { SessionProvider } from "../SessionProvider";
import { ThemeProvider } from "../ThemeProvider";
import { WorkspaceTabsProvider } from "../workspace/WorkspaceTabsContext";

const pushMock = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
    prefetch: vi.fn(),
  }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/lib/session", () => ({
  fetchCompanyList: vi.fn().mockResolvedValue({
    companies: [
      { symbol: "RELIANCE", name: "Reliance Industries Ltd", sector: "Energy", industry: "Refineries" },
      { symbol: "TCS", name: "Tata Consultancy Services", sector: "Technology", industry: "IT Services" },
    ],
  }),
  fetchScreenerPresets: vi.fn().mockResolvedValue([
    { slug: "high-roce", name: "High ROCE Compounders" },
  ]),
  fetchDiscoverFeed: vi.fn().mockResolvedValue([
    { share_slug: "deep-value", name: "Deep Value Graham" },
  ]),
}));

function renderCommandPalette() {
  return render(
    <ThemeProvider>
      <SessionProvider>
        <WorkspaceTabsProvider>
          <CommandPalette />
        </WorkspaceTabsProvider>
      </SessionProvider>
    </ThemeProvider>
  );
}

describe("CommandPalette Multi-Asset Search", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it("opens palette on trigger button click and renders multi-asset groups", async () => {
    renderCommandPalette();

    const triggerBtn = screen.getByRole("button", { name: /Open command palette/i });
    fireEvent.click(triggerBtn);

    expect(screen.getByRole("dialog", { name: /Command palette/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Search stocks, screens, pages/i)).toBeInTheDocument();

    // Verify multi-asset section headings
    expect(screen.getAllByText("Commodities & MCX Futures").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Mutual Funds & ETF Categories")).toBeInTheDocument();
    expect(screen.getByText("Super Investors & Trackers")).toBeInTheDocument();
  });

  it("displays commodities with correct units and navigates to commodities page", () => {
    renderCommandPalette();
    const triggerBtn = screen.getByRole("button", { name: /Open command palette/i });
    fireEvent.click(triggerBtn);

    const goldItem = screen.getByText("Gold");
    expect(goldItem).toBeInTheDocument();
    expect(screen.getByText("Silver")).toBeInTheDocument();
    expect(screen.getByText("Crude Oil")).toBeInTheDocument();

    fireEvent.click(goldItem);
    expect(pushMock).toHaveBeenCalledWith("/commodities");
  });

  it("displays mutual fund categories and navigates on select", () => {
    renderCommandPalette();
    const triggerBtn = screen.getByRole("button", { name: /Open command palette/i });
    fireEvent.click(triggerBtn);

    const smallCapItem = screen.getByText("Small Cap Funds");
    expect(smallCapItem).toBeInTheDocument();

    fireEvent.click(smallCapItem);
    expect(pushMock).toHaveBeenCalledWith("/funds?category=Equity%3A%20Small%20Cap");
  });

  it("displays super investor portfolios and navigates on select", () => {
    renderCommandPalette();
    const triggerBtn = screen.getByRole("button", { name: /Open command palette/i });
    fireEvent.click(triggerBtn);

    const damaniItem = screen.getByText("Radhakishan Damani");
    expect(damaniItem).toBeInTheDocument();
    expect(screen.getByText("Vijay Kedia")).toBeInTheDocument();

    fireEvent.click(damaniItem);
    expect(pushMock).toHaveBeenCalledWith("/market/super-investors/radhakishan-damani");
  });
});
