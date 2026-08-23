import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { CloneScreenButton } from "../CloneScreenButton";
import { SessionProvider } from "../SessionProvider";
import { ApiError } from "@/lib/session";
import type { User } from "@/lib/types";

const mocks = vi.hoisted(() => ({
  fetchCurrentUser: vi.fn(),
  cloneScreen: vi.fn(),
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

function renderButton() {
  return render(
    <SessionProvider>
      <CloneScreenButton slug="abc123" />
    </SessionProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchCurrentUser.mockResolvedValue(SIGNED_IN_USER);
});

describe("CloneScreenButton", () => {
  it("clones the screen and shows a link to the new copy on success", async () => {
    mocks.cloneScreen.mockResolvedValue({
      share_slug: "newslug1",
      name: "Quality compounders (mine)",
      type: "fundamental",
    });
    renderButton();

    fireEvent.click(await screen.findByRole("button", { name: /^clone$/i }));

    await waitFor(() => expect(mocks.cloneScreen).toHaveBeenCalledWith("abc123"));
    const link = await screen.findByRole("link", { name: /cloned/i });
    expect(link).toHaveAttribute("href", "/screener?share=newslug1");
  });

  it("shows an error and stays clickable when cloning fails", async () => {
    mocks.cloneScreen.mockRejectedValue(new ApiError(404, "Public screen not found"));
    renderButton();

    fireEvent.click(await screen.findByRole("button", { name: /^clone$/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/public screen not found/i);
    expect(screen.getByRole("button", { name: /^clone$/i })).toBeInTheDocument();
  });

  it("shows a sign-in prompt instead of the button for a signed-out visitor", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(null);
    renderButton();

    expect(await screen.findByText(/sign in to clone/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^clone$/i })).not.toBeInTheDocument();
  });
});
