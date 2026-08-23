import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import MyScreensPage from "../page";
import { SessionProvider } from "@/components/SessionProvider";
import type { MyScreen, User } from "@/lib/types";

const mocks = vi.hoisted(() => ({
  fetchCurrentUser: vi.fn(),
  fetchMyScreens: vi.fn(),
  updateScreenVisibility: vi.fn(),
}));

vi.mock("@/lib/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/session")>();
  return { ...actual, ...mocks };
});

const SIGNED_IN_USER: User = {
  id: "1",
  email: "trader@example.com",
  is_active: true,
  email_verified: true,
  is_admin: false,
  handle: null,
  created_at: "2026-08-01T00:00:00Z",
  subscription_tier: "free",
  subscription_expires_at: null,
  trial_used_at: null,
  effective_tier: "free",
};

function screenFixture(overrides: Partial<MyScreen> = {}): MyScreen {
  return {
    id: "10",
    name: "Quality compounders",
    type: "fundamental",
    description: "High ROE, low debt",
    is_public: false,
    share_slug: "abc123",
    updated_at: "2026-08-10T00:00:00Z",
    ...overrides,
  };
}

function renderPage() {
  return render(
    <SessionProvider>
      <MyScreensPage />
    </SessionProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchCurrentUser.mockResolvedValue(SIGNED_IN_USER);
  mocks.fetchMyScreens.mockResolvedValue([screenFixture()]);
});

describe("MyScreensPage", () => {
  it("shows a sign-in prompt for a signed-out visitor", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(null);
    renderPage();

    expect(
      await screen.findByText(/sign in to manage the screens/i),
    ).toBeInTheDocument();
  });

  it("renders a screen's details", async () => {
    renderPage();

    expect(await screen.findByText("Quality compounders")).toBeInTheDocument();
    expect(screen.getByText("High ROE, low debt")).toBeInTheDocument();
    expect(screen.getByText("Private")).toBeInTheDocument();
    expect(screen.getByText("fundamental")).toBeInTheDocument();
  });

  it("toggles publish state and reloads the list", async () => {
    mocks.updateScreenVisibility.mockResolvedValue({
      share_slug: "abc123",
      name: "Quality compounders",
      type: "fundamental",
    });
    renderPage();
    await screen.findByText("Quality compounders");

    fireEvent.click(screen.getByRole("button", { name: /^publish$/i }));

    await waitFor(() =>
      expect(mocks.updateScreenVisibility).toHaveBeenCalledWith("abc123", {
        is_public: true,
      }),
    );
    await waitFor(() => expect(mocks.fetchMyScreens).toHaveBeenCalledTimes(2));
  });

  it("saves name and description via the edit reveal, keeping is_public unchanged", async () => {
    mocks.updateScreenVisibility.mockResolvedValue({
      share_slug: "abc123",
      name: "Renamed screen",
      type: "fundamental",
    });
    renderPage();
    await screen.findByText("Quality compounders");

    fireEvent.click(screen.getByRole("button", { name: /^edit$/i }));

    const nameInput = screen.getByLabelText(/^name$/i);
    fireEvent.change(nameInput, { target: { value: "Renamed screen" } });
    fireEvent.click(screen.getByRole("button", { name: /^save$/i }));

    await waitFor(() =>
      expect(mocks.updateScreenVisibility).toHaveBeenCalledWith("abc123", {
        is_public: false,
        name: "Renamed screen",
        description: "High ROE, low debt",
      }),
    );
    await waitFor(() => expect(mocks.fetchMyScreens).toHaveBeenCalledTimes(2));
  });

  it("shows an empty-state message when there are no saved screens", async () => {
    mocks.fetchMyScreens.mockResolvedValue([]);
    renderPage();

    expect(
      await screen.findByText(/haven.t saved any screens yet/i),
    ).toBeInTheDocument();
  });
});
