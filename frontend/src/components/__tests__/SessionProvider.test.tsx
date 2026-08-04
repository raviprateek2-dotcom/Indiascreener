import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";

import { SessionProvider, useSession } from "../SessionProvider";

const mocks = vi.hoisted(() => ({ fetchCurrentUser: vi.fn() }));

vi.mock("@/lib/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/session")>();
  return { ...actual, fetchCurrentUser: mocks.fetchCurrentUser };
});

/** Renders the session status as text so it can be asserted directly. */
function StatusProbe() {
  const { status, user } = useSession();
  return <p data-testid="status">{user ? `${status}:${user.email}` : status}</p>;
}

function renderProbe() {
  return render(
    <SessionProvider>
      <StatusProbe />
    </SessionProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("SessionProvider", () => {
  it("starts as checking, not as signed out", async () => {
    // The distinction the discriminated status exists for. If the
    // initial state were "signed out", every page would render a
    // sign-in prompt for a moment before correcting itself.
    let resolve: (value: null) => void = () => {};
    mocks.fetchCurrentUser.mockReturnValue(
      new Promise<null>((r) => {
        resolve = r;
      }),
    );

    renderProbe();
    expect(screen.getByTestId("status")).toHaveTextContent("checking");

    resolve(null);
    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("signed-out"),
    );
  });

  it("reports the signed-in user once resolved", async () => {
    mocks.fetchCurrentUser.mockResolvedValue({
      id: "1",
      email: "a@example.com",
      is_active: true,
      email_verified: true,
      is_admin: false,
      created_at: "2026-08-01T00:00:00Z",
    });

    renderProbe();
    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("signed-in:a@example.com"),
    );
  });

  it("treats an unreachable backend as signed out, not as signed in", async () => {
    // The safe direction: a sign-in prompt rather than a half-rendered
    // private page.
    mocks.fetchCurrentUser.mockRejectedValue(new Error("network down"));

    renderProbe();
    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("signed-out"),
    );
  });

  it("checks the session exactly once on mount", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(null);

    const { rerender } = renderProbe();
    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("signed-out"),
    );

    rerender(
      <SessionProvider>
        <StatusProbe />
      </SessionProvider>,
    );
    expect(mocks.fetchCurrentUser).toHaveBeenCalledTimes(1);
  });

  it("refuses to be used outside a provider", () => {
    // A silent null context would surface much later as "why is the
    // header always signed out", so this fails loudly at the call site.
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<StatusProbe />)).toThrow(/SessionProvider/);
    spy.mockRestore();
  });
});
