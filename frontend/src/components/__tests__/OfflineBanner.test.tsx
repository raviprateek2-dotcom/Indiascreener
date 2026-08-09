import { afterEach, describe, expect, it } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { OfflineBanner } from "../OfflineBanner";

function setOnline(value: boolean) {
  Object.defineProperty(window.navigator, "onLine", {
    configurable: true,
    value,
  });
}

describe("OfflineBanner", () => {
  afterEach(() => {
    setOnline(true);
  });

  it("renders nothing while online", () => {
    setOnline(true);
    const { container } = render(<OfflineBanner />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows a real banner when the browser reports offline", () => {
    setOnline(false);
    render(<OfflineBanner />);
    expect(screen.getByRole("alert")).toHaveTextContent(/you're offline/i);
  });

  it("says the shown data won't update, not that it's broken", () => {
    setOnline(false);
    render(<OfflineBanner />);
    expect(screen.getByText(/won't update until your connection comes back/i)).toBeInTheDocument();
  });

  it("reacts to a real offline event after mount", () => {
    setOnline(true);
    render(<OfflineBanner />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    act(() => {
      setOnline(false);
      window.dispatchEvent(new Event("offline"));
    });
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });

  it("clears the banner on a real online event", () => {
    setOnline(false);
    render(<OfflineBanner />);
    expect(screen.getByRole("alert")).toBeInTheDocument();

    act(() => {
      setOnline(true);
      window.dispatchEvent(new Event("online"));
    });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
