import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { AuthForm } from "../AuthForm";
import { SessionProvider } from "../SessionProvider";
import { ApiError } from "@/lib/session";

/**
 * The session module is mocked at the boundary rather than stubbing
 * fetch, so these tests assert what the form *does* -- which call it
 * makes and what it shows the person -- instead of re-testing the
 * transport layer that session.ts already owns.
 *
 * fireEvent rather than user-event: @testing-library/user-event isn't a
 * dependency of this project, and adding one has a real cost here (the
 * lockfile plus a dev image rebuild, since node_modules lives in a named
 * volume). Nothing below depends on the richer event sequences
 * user-event simulates.
 */
const mocks = vi.hoisted(() => ({
  login: vi.fn(),
  signup: vi.fn(),
  fetchCurrentUser: vi.fn(),
  push: vi.fn(),
}));

vi.mock("@/lib/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/session")>();
  return {
    ...actual,
    login: mocks.login,
    signup: mocks.signup,
    fetchCurrentUser: mocks.fetchCurrentUser,
  };
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
}));

function renderForm(mode: "login" | "signup") {
  return render(
    <SessionProvider>
      <AuthForm mode={mode} />
    </SessionProvider>,
  );
}

function fillCredentials(email: string, password: string) {
  fireEvent.change(screen.getByLabelText(/email/i), { target: { value: email } });
  fireEvent.change(screen.getByLabelText(/^password$/i), {
    target: { value: password },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchCurrentUser.mockResolvedValue(null);
});

describe("AuthForm", () => {
  it("signs in and sends the person onward", async () => {
    mocks.login.mockResolvedValue({ id: "1", email: "a@example.com" });

    renderForm("login");
    fillCredentials("a@example.com", "correct-horse-battery");
    fireEvent.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() =>
      expect(mocks.login).toHaveBeenCalledWith("a@example.com", "correct-horse-battery"),
    );
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/"));
  });

  it("shows the server's own reason rather than a generic failure", async () => {
    // "Incorrect email or password" and "An account with this email
    // already exists" are both actionable. Replacing them with
    // "Something went wrong" would hide the fix.
    mocks.login.mockRejectedValue(new ApiError(401, "Incorrect email or password"));

    renderForm("login");
    fillCredentials("a@example.com", "wrong-password-here");
    fireEvent.click(screen.getByRole("button", { name: /sign in/i }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Incorrect email or password");
  });

  it("re-enables the button after a failure so the person can retry", async () => {
    mocks.login.mockRejectedValue(new ApiError(401, "Incorrect email or password"));

    renderForm("login");
    fillCredentials("a@example.com", "wrong-password-here");
    fireEvent.click(screen.getByRole("button", { name: /sign in/i }));

    await screen.findByRole("alert");
    expect(screen.getByRole("button", { name: /sign in/i })).toBeEnabled();
  });

  it("records consent with a version when creating an account", async () => {
    // users.accounts stores consent_given_at and consent_version for
    // DPDP purposes; an unversioned consent can't be audited later.
    mocks.signup.mockResolvedValue({ id: "1", email: "b@example.com" });

    renderForm("signup");
    fillCredentials("b@example.com", "correct-horse-battery");
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: /create account/i }));

    await waitFor(() => expect(mocks.signup).toHaveBeenCalled());
    const payload = mocks.signup.mock.calls[0][0];
    expect(payload.consent_given).toBe(true);
    expect(payload.consent_version).toBeTruthy();
  });

  // These two assert on markup rather than behaviour, but still await:
  // SessionProvider's session check is in flight from mount, and
  // asserting synchronously lets it resolve after the test ends, which
  // React reports as an unwrapped act() update. waitFor flushes it.
  it("asks for consent explicitly rather than pre-ticking it", async () => {
    // A pre-ticked consent box is not consent.
    renderForm("signup");
    await waitFor(() => expect(screen.getByRole("checkbox")).not.toBeChecked());
  });

  it("does not ask for consent when signing in", async () => {
    renderForm("login");
    await waitFor(() =>
      expect(screen.queryByRole("checkbox")).not.toBeInTheDocument(),
    );
  });

  it("never sends the password anywhere but the login call", async () => {
    // Rule 6 is about tokens, but the same instinct applies to the
    // password: it exists in component state for the duration of one
    // request and is never persisted.
    mocks.login.mockResolvedValue({ id: "1", email: "a@example.com" });

    renderForm("login");
    fillCredentials("a@example.com", "correct-horse-battery");
    fireEvent.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => expect(mocks.login).toHaveBeenCalled());
    expect(document.cookie).not.toContain("correct-horse-battery");
    expect(window.localStorage.length).toBe(0);
  });
});
