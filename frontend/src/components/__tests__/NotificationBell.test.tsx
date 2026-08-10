import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";

import { NotificationBell } from "../NotificationBell";
import { SessionProvider } from "../SessionProvider";

const mocks = vi.hoisted(() => ({
  fetchCurrentUser: vi.fn(),
  fetchNotifications: vi.fn(),
  markNotificationRead: vi.fn(),
  markAllNotificationsRead: vi.fn(),
}));

vi.mock("@/lib/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/session")>();
  return {
    ...actual,
    fetchCurrentUser: mocks.fetchCurrentUser,
    fetchNotifications: mocks.fetchNotifications,
    markNotificationRead: mocks.markNotificationRead,
    markAllNotificationsRead: mocks.markAllNotificationsRead,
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

function notification(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: "n1",
    title: "Alert triggered",
    body: "TCS: Price below ₹1,000",
    link: "/alerts",
    kind: "alert",
    related_alert_id: "a1",
    read_at: null,
    created_at: "2026-08-10T00:00:00Z",
    ...overrides,
  };
}

function renderBell() {
  return render(
    <SessionProvider>
      <NotificationBell />
    </SessionProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchNotifications.mockResolvedValue({
    notifications: [],
    unread_count: 0,
    disclaimer: "Informational only.",
  });
});

describe("NotificationBell", () => {
  it("renders nothing for a signed-out visitor", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(null);
    renderBell();
    await waitFor(() => expect(mocks.fetchCurrentUser).toHaveBeenCalled());
    expect(screen.queryByRole("button", { name: /notifications/i })).not.toBeInTheDocument();
  });

  it("shows an unread badge fetched on mount, before the panel is ever opened", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    mocks.fetchNotifications.mockResolvedValue({
      notifications: [],
      unread_count: 3,
      disclaimer: "d",
    });
    renderBell();

    expect(await screen.findByText("3")).toBeInTheDocument();
    // The badge fetch uses unread_only -- distinct from the full list
    // fetched only once the panel actually opens.
    expect(mocks.fetchNotifications).toHaveBeenCalledWith(true);
  });

  it("lazily loads the full list on first open, not before", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    mocks.fetchNotifications.mockImplementation(async (unreadOnly?: boolean) =>
      unreadOnly
        ? { notifications: [], unread_count: 1, disclaimer: "d" }
        : { notifications: [notification()], unread_count: 1, disclaimer: "d" },
    );
    renderBell();
    await waitFor(() => expect(mocks.fetchNotifications).toHaveBeenCalledWith(true));

    fireEvent.click(screen.getByRole("button", { name: /notifications/i }));

    expect(await screen.findByText("Alert triggered")).toBeInTheDocument();
    expect(screen.getByText(/TCS: Price below/)).toBeInTheDocument();
  });

  it("marks a single notification read and decrements the badge", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    mocks.fetchNotifications.mockResolvedValue({
      notifications: [notification()],
      unread_count: 1,
      disclaimer: "d",
    });
    mocks.markNotificationRead.mockResolvedValue({ ok: true });
    renderBell();
    await waitFor(() => expect(mocks.fetchNotifications).toHaveBeenCalled());

    fireEvent.click(screen.getByRole("button", { name: /notifications/i }));
    const item = await screen.findByText("Alert triggered");
    fireEvent.click(item.closest("a") ?? item);

    await waitFor(() => expect(mocks.markNotificationRead).toHaveBeenCalledWith("n1"));
    // Badge count optimistically drops from 1 to 0 -- no "0" badge shown.
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: /1 unread/i })).not.toBeInTheDocument(),
    );
  });

  it("mark-all-read clears the badge and only appears when something is unread", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    mocks.fetchNotifications.mockResolvedValue({
      notifications: [notification(), notification({ id: "n2", title: "Second" })],
      unread_count: 2,
      disclaimer: "d",
    });
    mocks.markAllNotificationsRead.mockResolvedValue({ marked_read: 2 });
    renderBell();
    await waitFor(() => expect(mocks.fetchNotifications).toHaveBeenCalled());

    fireEvent.click(screen.getByRole("button", { name: /notifications/i }));
    const markAll = await screen.findByRole("button", { name: /mark all read/i });
    fireEvent.click(markAll);

    await waitFor(() => expect(mocks.markAllNotificationsRead).toHaveBeenCalled());
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: /mark all read/i })).not.toBeInTheDocument(),
    );
  });

  it("shows a plain button (not a nested link-in-button) when there's no link", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(USER);
    mocks.fetchNotifications.mockResolvedValue({
      notifications: [notification({ link: null, title: "Your morning digest" })],
      unread_count: 1,
      disclaimer: "d",
    });
    renderBell();
    await waitFor(() => expect(mocks.fetchNotifications).toHaveBeenCalled());

    fireEvent.click(screen.getByRole("button", { name: /notifications/i }));
    const title = await screen.findByText("Your morning digest");
    const row = within(title.closest("li") as HTMLElement);
    expect(row.getByRole("button")).toBeInTheDocument();
    expect(row.queryByRole("link")).not.toBeInTheDocument();
  });
});
