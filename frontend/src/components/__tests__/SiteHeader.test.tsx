import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { SiteHeader } from "../SiteHeader";
import { SessionProvider } from "../SessionProvider";
import { ThemeProvider } from "../ThemeProvider";

const mocks = vi.hoisted(() => ({
  fetchCurrentUser: vi.fn(),
  logout: vi.fn(),
  push: vi.fn(),
  pathname: "/",
}));

vi.mock("@/lib/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/session")>();
  return {
    ...actual,
    fetchCurrentUser: mocks.fetchCurrentUser,
    logout: mocks.logout,
  };
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
  usePathname: () => mocks.pathname,
}));

// Mock child widgets so tests focus on SiteHeader behavior
vi.mock("../CommandPalette", () => ({
  CommandPalette: () => <div data-testid="command-palette" />,
}));
vi.mock("../NotificationBell", () => ({
  NotificationBell: () => <div data-testid="notification-bell" />,
}));
vi.mock("../ThemeToggle", () => ({
  ThemeToggle: () => <div data-testid="theme-toggle" />,
}));

const REGULAR_USER = {
  id: "u1",
  email: "investor@example.com",
  is_active: true,
  email_verified: true,
  is_admin: false,
  created_at: "2026-08-01T00:00:00Z",
};

const ADMIN_USER = {
  ...REGULAR_USER,
  id: "admin1",
  email: "admin@indiscreener.com",
  is_admin: true,
};

function renderHeader() {
  return render(
    <ThemeProvider>
      <SessionProvider>
        <SiteHeader />
      </SessionProvider>
    </ThemeProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.pathname = "/";
  mocks.fetchCurrentUser.mockResolvedValue(null);
  mocks.logout.mockResolvedValue(undefined);
});

describe("SiteHeader", () => {
  it("renders brand and public navigation links for a signed-out visitor", async () => {
    renderHeader();
    await waitFor(() => expect(mocks.fetchCurrentUser).toHaveBeenCalled());

    expect(screen.getByRole("link", { name: /The.*Screener/i })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Markets" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: "Screener" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: "Community" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: "Sectors" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: "Compare" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: "Funds" }).length).toBeGreaterThan(0);

    // Secondary links are behind the "More" dropdown
    const moreButton = screen.getByRole("button", { name: /more/i });
    expect(moreButton).toBeInTheDocument();
    fireEvent.click(moreButton);
    expect(screen.getAllByRole("link", { name: "Academy" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: "Commodities" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: "Calculator" }).length).toBeGreaterThan(0);

    // Private links should NOT be shown
    expect(screen.queryByRole("link", { name: "Watchlist" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Portfolio" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Admin" })).not.toBeInTheDocument();

    // Sign in / Sign up CTA present
    expect(screen.getByRole("link", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create account" })).toBeInTheDocument();
  });

  it("renders private links and user email for signed-in user", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(REGULAR_USER);
    renderHeader();

    await waitFor(() => expect(screen.getByText("investor@example.com")).toBeInTheDocument());

    expect(screen.getAllByRole("link", { name: "Watchlist" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: "Portfolio" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: "Alerts" }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("link", { name: "Admin" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });

  it("renders Admin link when user has admin privileges", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(ADMIN_USER);
    renderHeader();

    await waitFor(() => expect(screen.getByText("admin@indiscreener.com")).toBeInTheDocument());

    const moreButton = screen.getByRole("button", { name: /more/i });
    fireEvent.click(moreButton);
    expect(screen.getAllByRole("link", { name: "Admin" }).length).toBeGreaterThan(0);
  });

  it("highlights current active route", async () => {
    mocks.pathname = "/screener";
    renderHeader();
    await waitFor(() => expect(mocks.fetchCurrentUser).toHaveBeenCalled());

    const screenerLink = screen.getAllByRole("link", { name: "Screener" })[0];
    expect(screenerLink).toHaveAttribute("aria-current", "page");
  });

  it("toggles mobile drawer on hamburger button click and closes on Escape", async () => {
    renderHeader();
    await waitFor(() => expect(mocks.fetchCurrentUser).toHaveBeenCalled());

    const menuButton = screen.getByRole("button", { name: /open menu/i });
    expect(menuButton).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("dialog", { name: "Navigation menu" })).not.toBeInTheDocument();

    // Open drawer
    fireEvent.click(menuButton);
    expect(menuButton).toHaveAttribute("aria-expanded", "true");
    const drawer = screen.getByRole("dialog", { name: "Navigation menu" });
    expect(drawer).toBeInTheDocument();

    // Close on Escape key
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Navigation menu" })).not.toBeInTheDocument();
  });

  it("closes drawer when backdrop is clicked", async () => {
    renderHeader();
    await waitFor(() => expect(mocks.fetchCurrentUser).toHaveBeenCalled());

    const menuButton = screen.getByRole("button", { name: /open menu/i });
    fireEvent.click(menuButton);
    expect(screen.getByRole("dialog", { name: "Navigation menu" })).toBeInTheDocument();

    // Click backdrop
    const backdrop = document.querySelector(".fixed.inset-0.z-40");
    expect(backdrop).toBeInTheDocument();
    if (backdrop) {
      fireEvent.click(backdrop);
    }
    expect(screen.queryByRole("dialog", { name: "Navigation menu" })).not.toBeInTheDocument();
  });

  it("handles sign out flow properly", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(REGULAR_USER);
    renderHeader();
    await waitFor(() => expect(screen.getByText("investor@example.com")).toBeInTheDocument());

    const signOutBtn = screen.getByRole("button", { name: "Sign out" });
    fireEvent.click(signOutBtn);

    await waitFor(() => expect(mocks.logout).toHaveBeenCalled());
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/"));
  });
});
