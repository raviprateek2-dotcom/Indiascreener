import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { StaleDataBanner } from "../StaleDataBanner";

describe("StaleDataBanner", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-09T12:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("says nothing when there's no timestamp at all", () => {
    const { container } = render(<StaleDataBanner refreshedAt={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("says nothing when the data is fresh", () => {
    const { container } = render(
      <StaleDataBanner refreshedAt="2026-08-09T11:30:00Z" />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("states the real age once past the staleness threshold", () => {
    render(<StaleDataBanner refreshedAt="2026-08-08T10:00:00Z" staleAfterHours={20} />);
    expect(screen.getByText(/last refreshed 1 day ago/i)).toBeInTheDocument();
  });

  it("respects a custom staleness threshold", () => {
    const { container } = render(
      <StaleDataBanner refreshedAt="2026-08-09T10:30:00Z" staleAfterHours={1} />,
    );
    expect(container).not.toBeEmptyDOMElement();
  });

  it("never implies live data when the cache is old", () => {
    render(<StaleDataBanner refreshedAt="2026-08-06T12:00:00Z" />);
    expect(screen.getByText(/may not reflect the most recent trading session/i)).toBeInTheDocument();
  });
});
