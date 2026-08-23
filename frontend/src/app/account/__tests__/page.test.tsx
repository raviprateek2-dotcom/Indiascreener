/**
 * Self-service DPDP export/deletion page. Same pattern as
 * admin/__tests__/page.test.tsx: mocks only @/lib/session and the
 * resolved session, exercises the real page.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import AccountPage from "../page";
import { SessionProvider } from "@/components/SessionProvider";
import { ApiError } from "@/lib/session";
import type { User } from "@/lib/types";

const mocks = vi.hoisted(() => ({
  fetchCurrentUser: vi.fn(),
  exportSelfAccount: vi.fn(),
  deleteSelfAccount: vi.fn(),
  updateHandle: vi.fn(),
  logout: vi.fn(),
  push: vi.fn(),
}));

vi.mock("@/lib/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/session")>();
  return { ...actual, ...mocks };
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
}));

const USER: User = {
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

function renderPage() {
  return render(
    <SessionProvider>
      <AccountPage />
    </SessionProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.logout.mockResolvedValue({ message: "Signed out" });
});

describe("AccountPage", () => {
  it("shows a sign-in prompt for a signed-out visitor", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(null);
    renderPage();

    expect(await screen.findByRole("link", { name: /sign in/i })).toBeInTheDocument();
    expect(mocks.exportSelfAccount).not.toHaveBeenCalled();
  });

  it("renders account details for a signed-in visitor", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    renderPage();

    expect(await screen.findByText("trader@example.com")).toBeInTheDocument();
    expect(screen.getByText("Yes")).toBeInTheDocument();
  });

  it("shows a placeholder when no handle is set, and saves a new one", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    mocks.updateHandle.mockResolvedValue({ handle: "quant_trader" });
    renderPage();
    await screen.findByText("trader@example.com");

    const input = screen.getByLabelText(/handle/i) as HTMLInputElement;
    expect(input.value).toBe("");
    expect(input.placeholder).toMatch(/not set/i);

    fireEvent.change(input, { target: { value: "quant_trader" } });
    fireEvent.click(screen.getByRole("button", { name: /^save$/i }));

    await waitFor(() =>
      expect(mocks.updateHandle).toHaveBeenCalledWith("quant_trader"),
    );
    await waitFor(() => expect(mocks.fetchCurrentUser).toHaveBeenCalledTimes(2)); // refresh()
  });

  it("renders an existing handle and surfaces a collision error", async () => {
    mocks.fetchCurrentUser.mockResolvedValue({ ...USER, handle: "current_handle" });
    mocks.updateHandle.mockRejectedValue(new ApiError(409, "'taken_handle' is already taken."));
    renderPage();
    await screen.findByText("trader@example.com");

    const input = screen.getByLabelText(/handle/i) as HTMLInputElement;
    await waitFor(() => expect(input.value).toBe("current_handle"));

    fireEvent.change(input, { target: { value: "taken_handle" } });
    fireEvent.click(screen.getByRole("button", { name: /^save$/i }));

    expect(await screen.findByText(/already taken/i)).toBeInTheDocument();
  });

  it("triggers a file download when exporting data", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    mocks.exportSelfAccount.mockResolvedValue(new Blob(["{}"], { type: "application/json" }));
    globalThis.URL.createObjectURL = vi.fn(() => "blob:stub");
    globalThis.URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    renderPage();
    await screen.findByText("trader@example.com");

    fireEvent.click(screen.getByRole("button", { name: /download your data/i }));

    await waitFor(() => expect(mocks.exportSelfAccount).toHaveBeenCalled());
  });

  it("requires typing DELETE before a delete can be confirmed", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    renderPage();
    await screen.findByText("trader@example.com");

    fireEvent.click(screen.getByRole("button", { name: /delete my account/i }));
    const confirmInput = await screen.findByLabelText(/type delete to confirm/i);
    const confirmButton = screen.getByRole("button", { name: /confirm delete/i });

    fireEvent.change(confirmInput, { target: { value: "sure" } });
    expect(confirmButton).toBeDisabled();

    fireEvent.change(confirmInput, { target: { value: "delete" } });
    expect(confirmButton).not.toBeDisabled();

    mocks.deleteSelfAccount.mockResolvedValue({ message: "Account data has been deleted" });
    fireEvent.click(confirmButton);

    await waitFor(() => expect(mocks.deleteSelfAccount).toHaveBeenCalled());
  });

  it("shows a confirmation and signs out after a successful deletion", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    mocks.deleteSelfAccount.mockResolvedValue({ message: "Account data has been deleted" });
    renderPage();
    await screen.findByText("trader@example.com");

    fireEvent.click(screen.getByRole("button", { name: /delete my account/i }));
    fireEvent.change(await screen.findByLabelText(/type delete to confirm/i), {
      target: { value: "DELETE" },
    });
    fireEvent.click(screen.getByRole("button", { name: /confirm delete/i }));

    expect(await screen.findByRole("status")).toHaveTextContent(/account has been deleted/i);
    await waitFor(() => expect(mocks.logout).toHaveBeenCalled());
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/"));
  });

  it("surfaces an error and lets the person retry when deletion fails", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    mocks.deleteSelfAccount.mockRejectedValue(new Error("boom"));
    renderPage();
    await screen.findByText("trader@example.com");

    fireEvent.click(screen.getByRole("button", { name: /delete my account/i }));
    fireEvent.change(await screen.findByLabelText(/type delete to confirm/i), {
      target: { value: "DELETE" },
    });
    fireEvent.click(screen.getByRole("button", { name: /confirm delete/i }));

    expect(
      await screen.findByText(/couldn.t delete the account/i),
    ).toBeInTheDocument();
    expect(mocks.push).not.toHaveBeenCalled();
  });
});
