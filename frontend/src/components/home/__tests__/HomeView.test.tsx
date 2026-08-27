import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

import { HomeView } from "../HomeView";
import * as sessionModule from "@/components/SessionProvider";

describe("HomeView Component", () => {
  it("renders LandingPage with value proposition for signed-out visitors by default", () => {
    vi.spyOn(sessionModule, "useSession").mockReturnValue({
      status: "signed-out",
      user: null,
      refresh: vi.fn(),
    });

    render(
      <HomeView>
        <div data-testid="live-market-content">Live Markets Dashboard</div>
      </HomeView>
    );

    expect(screen.getByRole("heading", { level: 1, name: /Financial intelligence/i })).toBeInTheDocument();
    expect(screen.queryByTestId("live-market-content")).not.toBeInTheDocument();
  });

  it("allows a visitor to toggle into Public Visitor Mode and back to Product Overview", () => {
    vi.spyOn(sessionModule, "useSession").mockReturnValue({
      status: "signed-out",
      user: null,
      refresh: vi.fn(),
    });

    render(
      <HomeView>
        <div data-testid="live-market-content">Live Markets Dashboard</div>
      </HomeView>
    );

    const exploreButton = screen.getByRole("button", { name: /Browse Markets Overview/i });
    fireEvent.click(exploreButton);

    expect(screen.getByTestId("live-market-content")).toBeInTheDocument();
    expect(screen.getByText(/Viewing Markets in Public Visitor Mode/i)).toBeInTheDocument();

    const backButton = screen.getByRole("button", { name: /Back to Product Overview/i });
    fireEvent.click(backButton);

    expect(screen.getByRole("heading", { level: 1, name: /Financial intelligence/i })).toBeInTheDocument();
    expect(screen.queryByTestId("live-market-content")).not.toBeInTheDocument();
  });

  it("renders live market children directly for signed-in users", () => {
    vi.spyOn(sessionModule, "useSession").mockReturnValue({
      status: "signed-in",
      user: {
        id: "1",
        email: "user@example.com",
        handle: "user",
        is_active: true,
        email_verified: true,
        is_admin: false,
        created_at: "2026-01-01T00:00:00Z",
        subscription_tier: "free",
        subscription_expires_at: null,
        trial_used_at: null,
        effective_tier: "free",
      },
      refresh: vi.fn(),
    });

    render(
      <HomeView>
        <div data-testid="live-market-content">Live Markets Dashboard</div>
      </HomeView>
    );

    expect(screen.getByTestId("live-market-content")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 1, name: /Financial intelligence/i })).not.toBeInTheDocument();
  });
});
