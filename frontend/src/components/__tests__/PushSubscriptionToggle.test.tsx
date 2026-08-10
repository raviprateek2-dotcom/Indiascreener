import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { PushSubscriptionToggle } from "../PushSubscriptionToggle";
import { SessionProvider } from "../SessionProvider";

const mocks = vi.hoisted(() => ({
  fetchCurrentUser: vi.fn(),
  fetchVapidPublicKey: vi.fn(),
  subscribeToPush: vi.fn(),
  unsubscribeFromPush: vi.fn(),
}));

vi.mock("@/lib/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/session")>();
  return {
    ...actual,
    fetchCurrentUser: mocks.fetchCurrentUser,
    fetchVapidPublicKey: mocks.fetchVapidPublicKey,
    subscribeToPush: mocks.subscribeToPush,
    unsubscribeFromPush: mocks.unsubscribeFromPush,
  };
});

const USER = {
  id: "1",
  email: "a@example.com",
  is_active: true,
  email_verified: true,
  is_admin: false,
  created_at: "2026-08-01T00:00:00Z",
};

function renderToggle() {
  return render(
    <SessionProvider>
      <PushSubscriptionToggle />
    </SessionProvider>,
  );
}

// jsdom implements neither ServiceWorkerContainer nor PushManager --
// test-environment gap, not a production shim (same posture as the
// other browser-API stubs in vitest.setup.ts). Installed per-test here
// rather than globally, since this is the first component that needs
// them.
let getRegistrationMock: ReturnType<typeof vi.fn>;
let readyRegistration: {
  pushManager: { getSubscription: ReturnType<typeof vi.fn>; subscribe: ReturnType<typeof vi.fn> };
};

function installServiceWorkerStub(options: {
  existingSubscription?: object | null;
  subscribeResult?: object;
  subscribeRejects?: boolean;
}) {
  const pushManager = {
    getSubscription: vi.fn().mockResolvedValue(options.existingSubscription ?? null),
    subscribe: options.subscribeRejects
      ? vi.fn().mockRejectedValue(new Error("permission denied"))
      : vi.fn().mockResolvedValue(
          options.subscribeResult ?? {
            endpoint: "https://push.example/new",
            toJSON: () => ({
              endpoint: "https://push.example/new",
              keys: { p256dh: "p", auth: "a" },
            }),
          },
        ),
  };
  readyRegistration = { pushManager };
  getRegistrationMock = vi.fn().mockResolvedValue(
    options.existingSubscription === undefined ? null : { pushManager },
  );

  Object.defineProperty(window, "PushManager", { value: class {}, configurable: true });
  Object.defineProperty(navigator, "serviceWorker", {
    value: {
      getRegistration: getRegistrationMock,
      ready: Promise.resolve(readyRegistration),
    },
    configurable: true,
  });
}

afterEach(() => {
  vi.clearAllMocks();
  // Both stubs are installed via Object.defineProperty (configurable),
  // which persists across tests unless explicitly removed here --
  // without this, the "no push support" test would silently pass using
  // a previous test's leftover stub instead of jsdom's real default.
  // @ts-expect-error -- test-only cleanup of a stub installed above.
  delete window.PushManager;
  // @ts-expect-error -- test-only cleanup of a stub installed above.
  delete navigator.serviceWorker;
});

beforeEach(() => {
  mocks.fetchVapidPublicKey.mockResolvedValue({ vapid_public_key: "a-real-vapid-key" });
});

describe("PushSubscriptionToggle", () => {
  it("renders nothing for a signed-out visitor", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(null);
    renderToggle();
    await waitFor(() => expect(mocks.fetchCurrentUser).toHaveBeenCalled());
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("renders nothing when the browser has no push support", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    // No installServiceWorkerStub call -- serviceWorker/PushManager stay absent.
    renderToggle();
    await waitFor(() => expect(mocks.fetchCurrentUser).toHaveBeenCalled());
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("renders nothing when push isn't configured server-side", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    mocks.fetchVapidPublicKey.mockResolvedValue({ vapid_public_key: null });
    installServiceWorkerStub({ existingSubscription: null });
    renderToggle();
    await waitFor(() => expect(mocks.fetchVapidPublicKey).toHaveBeenCalled());
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("shows unchecked when supported and configured but not subscribed", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    installServiceWorkerStub({ existingSubscription: null });
    renderToggle();

    const checkbox = await screen.findByRole("checkbox");
    expect(checkbox).not.toBeChecked();
  });

  it("shows checked when a real subscription already exists", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    installServiceWorkerStub({ existingSubscription: { endpoint: "https://push.example/x" } });
    renderToggle();

    const checkbox = await screen.findByRole("checkbox");
    expect(checkbox).toBeChecked();
  });

  it("subscribes and posts the real subscription to the backend", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    mocks.subscribeToPush.mockResolvedValue({ ok: true });
    installServiceWorkerStub({ existingSubscription: null });
    renderToggle();

    const checkbox = await screen.findByRole("checkbox");
    fireEvent.click(checkbox);

    await waitFor(() =>
      expect(mocks.subscribeToPush).toHaveBeenCalledWith({
        endpoint: "https://push.example/new",
        keys: { p256dh: "p", auth: "a" },
      }),
    );
    await waitFor(() => expect(checkbox).toBeChecked());
  });

  it("shows a stated error and stays unchecked when the browser denies permission", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    installServiceWorkerStub({ existingSubscription: null, subscribeRejects: true });
    renderToggle();

    const checkbox = await screen.findByRole("checkbox");
    fireEvent.click(checkbox);

    expect(await screen.findByText(/couldn't enable push notifications/i)).toBeInTheDocument();
    await waitFor(() => expect(checkbox).not.toBeChecked());
  });

  it("unsubscribes and tells the backend to forget the endpoint", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    mocks.unsubscribeFromPush.mockResolvedValue({ ok: true });
    const unsubscribe = vi.fn().mockResolvedValue(undefined);
    installServiceWorkerStub({
      existingSubscription: { endpoint: "https://push.example/existing", unsubscribe },
    });
    renderToggle();

    const checkbox = await screen.findByRole("checkbox");
    expect(checkbox).toBeChecked();
    fireEvent.click(checkbox);

    await waitFor(() =>
      expect(mocks.unsubscribeFromPush).toHaveBeenCalledWith("https://push.example/existing"),
    );
    expect(unsubscribe).toHaveBeenCalled();
    await waitFor(() => expect(checkbox).not.toBeChecked());
  });
});
