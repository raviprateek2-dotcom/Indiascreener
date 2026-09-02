import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { UpgradePrompt } from "@/components/ui/UpgradePrompt";
import ProGate from "@/components/ProGate";

vi.mock("@/lib/subscription", () => ({
  useSubscription: vi.fn().mockReturnValue({ isPro: false, subscription: null }),
}));

vi.mock("@/lib/analytics", () => ({
  trackProGateImpression: vi.fn(),
  trackFeatureUsed: vi.fn(),
}));

describe("Milestone 2 UI & Monetization Components", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  describe("UpgradePrompt Component", () => {
    it("renders upgrade prompt for free users and handles dismissal", () => {
      render(
        <UpgradePrompt
          id="screener_quota"
          title="Approaching Daily Screen Limit"
          description="You have used 3 of 5 free screen runs today."
        />,
      );

      expect(screen.getByText("Approaching Daily Screen Limit")).toBeInTheDocument();
      expect(screen.getByText("You have used 3 of 5 free screen runs today.")).toBeInTheDocument();

      const dismissBtn = screen.getByRole("button", { name: /dismiss upgrade prompt/i });
      fireEvent.click(dismissBtn);

      expect(screen.queryByText("Approaching Daily Screen Limit")).not.toBeInTheDocument();
      expect(localStorage.getItem("indiscreener_upgrade_dismiss_screener_quota")).not.toBeNull();
    });
  });

  describe("ProGate Component", () => {
    it("renders soft gate with blur and Pro badge for free users", () => {
      render(
        <ProGate feature="DCF Sensitivity Matrix" variant="soft">
          <div>Sensitive Financial Models</div>
        </ProGate>,
      );

      expect(screen.getByText("Sensitive Financial Models")).toBeInTheDocument();
      expect(screen.getByText("DCF Sensitivity Matrix requires Pro")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /upgrade to pro/i })).toHaveAttribute("href", "/pricing");
    });

    it("renders hard gate with standalone card for premium features", () => {
      render(
        <ProGate feature="Forensic Accounting Audit" variant="hard">
          <div>Hidden Deep Forensics</div>
        </ProGate>,
      );

      expect(screen.getByText("Unlock Forensic Accounting Audit")).toBeInTheDocument();
      expect(screen.queryByText("Hidden Deep Forensics")).not.toBeInTheDocument();
    });
  });
});
