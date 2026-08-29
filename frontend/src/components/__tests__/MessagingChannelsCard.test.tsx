import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { MessagingChannelsCard } from "../MessagingChannelsCard";

const mocks = vi.hoisted(() => ({
  fetchMessagingChannels: vi.fn(),
  updateMessagingChannels: vi.fn(),
}));

vi.mock("@/lib/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/session")>();
  return {
    ...actual,
    fetchMessagingChannels: mocks.fetchMessagingChannels,
    updateMessagingChannels: mocks.updateMessagingChannels,
  };
});

describe("MessagingChannelsCard", () => {
  beforeEach(() => {
    mocks.fetchMessagingChannels.mockReset();
    mocks.updateMessagingChannels.mockReset();
  });

  it("shows linked-but-pending when a channel is linked but not configured", async () => {
    mocks.fetchMessagingChannels.mockResolvedValue({
      telegram: { linked: true, configured: false },
      whatsapp: { linked: false, configured: false },
    });

    render(<MessagingChannelsCard />);

    expect(await screen.findByText(/Linked · pending activation/i)).toBeInTheDocument();
    expect(screen.getByText(/Not linked/i)).toBeInTheDocument();
  });

  it("links Telegram by chat id and reflects the returned state", async () => {
    mocks.fetchMessagingChannels.mockResolvedValue({
      telegram: { linked: false, configured: true },
      whatsapp: { linked: false, configured: false },
    });
    mocks.updateMessagingChannels.mockResolvedValue({
      telegram: { linked: true, configured: true },
      whatsapp: { linked: false, configured: false },
    });

    render(<MessagingChannelsCard />);
    const input = await screen.findByPlaceholderText(/123456789/);
    fireEvent.change(input, { target: { value: "555111" } });
    // Telegram is the first channel row, so its Link button is index 0.
    fireEvent.click(screen.getAllByRole("button", { name: /^Link$/ })[0]);

    await waitFor(() =>
      expect(mocks.updateMessagingChannels).toHaveBeenCalledWith({ telegram_chat_id: "555111" }),
    );
    expect(await screen.findByText(/Linked · live/i)).toBeInTheDocument();
  });

  it("surfaces a validation error from the server", async () => {
    const { ApiError } = await import("@/lib/session");
    mocks.fetchMessagingChannels.mockResolvedValue({
      telegram: { linked: false, configured: true },
      whatsapp: { linked: false, configured: false },
    });
    mocks.updateMessagingChannels.mockRejectedValue(new ApiError(400, "bad number"));

    render(<MessagingChannelsCard />);
    const phone = await screen.findByPlaceholderText(/98765/);
    fireEvent.change(phone, { target: { value: "12" } });
    fireEvent.click(screen.getAllByRole("button", { name: /^Link$/ })[1]);

    expect(await screen.findByText("bad number")).toBeInTheDocument();
  });
});
