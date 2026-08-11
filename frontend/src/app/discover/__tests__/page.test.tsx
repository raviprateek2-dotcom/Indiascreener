/**
 * The discover feed -- the missing frontend half of Prompt 17 Slice C.
 * fetchDiscoverFeed already existed (CommandPalette's ⌘K search), this
 * is the first page that actually browses it.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import DiscoverPage from "../page";
import type { DiscoverScreen } from "@/lib/types";

const mocks = vi.hoisted(() => ({
  fetchDiscoverFeed: vi.fn(),
  reportScreen: vi.fn(),
}));

vi.mock("@/lib/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/session")>();
  return { ...actual, ...mocks };
});

function item(overrides: Partial<DiscoverScreen> = {}): DiscoverScreen {
  return {
    share_slug: "abc123",
    name: "Quality compounders (mine)",
    description: "High ROE, low debt",
    type: "fundamental",
    creator_handle: "quant_trader",
    match_count: 12,
    usage_count: 4,
    updated_at: "2026-08-10T00:00:00Z",
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchDiscoverFeed.mockResolvedValue([item()]);
});

describe("DiscoverPage", () => {
  it("renders a public screen's details", async () => {
    render(<DiscoverPage />);

    expect(await screen.findByText("Quality compounders (mine)")).toBeInTheDocument();
    expect(screen.getByText("High ROE, low debt")).toBeInTheDocument();
    expect(screen.getByText(/by quant_trader/i)).toBeInTheDocument();
    expect(screen.getByText(/12 matches/i)).toBeInTheDocument();
  });

  it("shows a distinct message when match_count is null, never as 0 matches", async () => {
    mocks.fetchDiscoverFeed.mockResolvedValue([item({ match_count: null })]);
    render(<DiscoverPage />);

    expect(await screen.findByText(/match count unavailable/i)).toBeInTheDocument();
    expect(screen.queryByText(/0 matches/i)).not.toBeInTheDocument();
  });

  it("falls back to Anonymous when no creator handle is set", async () => {
    mocks.fetchDiscoverFeed.mockResolvedValue([item({ creator_handle: null })]);
    render(<DiscoverPage />);

    expect(await screen.findByText(/by anonymous/i)).toBeInTheDocument();
  });

  it("re-fetches with the other sort value when the toggle is clicked", async () => {
    render(<DiscoverPage />);
    await screen.findByText("Quality compounders (mine)");
    expect(mocks.fetchDiscoverFeed).toHaveBeenCalledWith("popularity");

    fireEvent.click(screen.getByRole("button", { name: /^recent$/i }));
    await waitFor(() => expect(mocks.fetchDiscoverFeed).toHaveBeenCalledWith("recency"));
  });

  it("shows an empty-state message when nothing has been published yet", async () => {
    mocks.fetchDiscoverFeed.mockResolvedValue([]);
    render(<DiscoverPage />);

    expect(await screen.findByText(/no public screens yet/i)).toBeInTheDocument();
  });

  it("links each screen to the shared-query view", async () => {
    render(<DiscoverPage />);
    await screen.findByText("Quality compounders (mine)");

    const links = screen.getAllByRole("link", { name: /quality compounders|run this screen/i });
    expect(links[0]).toHaveAttribute("href", "/screener?share=abc123");
  });
});
