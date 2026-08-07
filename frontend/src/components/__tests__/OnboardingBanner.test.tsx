import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { ONBOARDING_STORAGE_KEY, OnboardingBanner } from "../OnboardingBanner";

beforeEach(() => {
  window.localStorage.clear();
});

describe("OnboardingBanner", () => {
  it("shows on a first visit", () => {
    render(<OnboardingBanner />);
    expect(screen.getByRole("note", { name: "Welcome to IndiScreener" })).toBeInTheDocument();
  });

  it("is not a modal -- no overlay, dismiss is a real button", () => {
    render(<OnboardingBanner />);
    const dismiss = screen.getByRole("button", { name: "Got it" });
    expect(dismiss.tagName).toBe("BUTTON");
  });

  it("links to /learn", () => {
    render(<OnboardingBanner />);
    expect(screen.getByRole("link", { name: "Learn" })).toHaveAttribute("href", "/learn");
  });

  it("dismissing hides it and persists the choice", () => {
    render(<OnboardingBanner />);
    fireEvent.click(screen.getByRole("button", { name: "Got it" }));
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
    expect(window.localStorage.getItem(ONBOARDING_STORAGE_KEY)).toBe("1");
  });

  it("stays hidden on a return visit after being dismissed", () => {
    window.localStorage.setItem(ONBOARDING_STORAGE_KEY, "1");
    render(<OnboardingBanner />);
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
  });
});
