import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { ThemeProvider, useTheme } from "../ThemeProvider";
import { ThemeToggle } from "../ThemeToggle";
import { THEME_STORAGE_KEY } from "@/lib/theme";

/** A second, independent consumer -- standing in for PriceChart, or any
 * other component that reads the theme somewhere else in the tree. */
function OtherConsumer() {
  const { resolved } = useTheme();
  return <span data-testid="other-consumer">{resolved}</span>;
}

function renderApp() {
  return render(
    <ThemeProvider>
      <ThemeToggle />
      <OtherConsumer />
    </ThemeProvider>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.classList.remove("light", "dark");
});

describe("useTheme outside a provider", () => {
  it("throws rather than silently returning a default", () => {
    // A component reading garbage from a missing provider is worse than
    // an obvious crash on the very first render.
    function Bare() {
      useTheme();
      return null;
    }
    expect(() => render(<Bare />)).toThrow(/must be used inside a ThemeProvider/);
  });
});

describe("every consumer stays in sync", () => {
  it("clicking the toggle updates a second, unrelated consumer too", () => {
    // This is the bug the provider exists to prevent: an earlier version
    // gave each call site its own independent state, so ThemeToggle could
    // update while a chart elsewhere on the page didn't hear about it.
    renderApp();
    fireEvent.click(screen.getByRole("radio", { name: "Light" }));
    expect(screen.getByTestId("other-consumer")).toHaveTextContent("light");

    fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
    expect(screen.getByTestId("other-consumer")).toHaveTextContent("dark");
  });

  it("applies the resolved theme as a class on <html>, not just in React state", () => {
    // PriceChart and the Recharts components read the CSS custom
    // property, which only exists if the class actually landed on the
    // real DOM element -- a React-only value would be invisible to them.
    renderApp();
    fireEvent.click(screen.getByRole("radio", { name: "Light" }));
    expect(document.documentElement.classList.contains("light")).toBe(true);
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });
});

describe("the System option", () => {
  it("is a real, storable choice, not just the unset default", () => {
    // Picking Light, then picking System back, must actually persist
    // "follow the OS" -- not just look that way until the next reload.
    renderApp();
    fireEvent.click(screen.getByRole("radio", { name: "Light" }));
    fireEvent.click(screen.getByRole("radio", { name: "System" }));
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("system");
  });

  it("persists the choice across a remount", () => {
    const { unmount } = renderApp();
    fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
    unmount();

    // Synchronous, not awaited: useSyncExternalStore's getServerSnapshot
    // path only applies during actual hydration (hydrateRoot), and RTL's
    // render() does a plain client render instead. The real stored value
    // is available on the very first render, with nothing to correct
    // afterward.
    renderApp();
    expect(screen.getByRole("radio", { name: "Dark" })).toBeChecked();
  });
});

describe("ThemeToggle", () => {
  it("exposes the three options as a single radio group, not three buttons", () => {
    // Radios, not buttons: this is one choice among three mutually
    // exclusive options, and a group gets keyboard and screen-reader
    // semantics for free that a row of buttons would have to reimplement.
    renderApp();
    const group = screen.getByRole("group", { name: /colour theme/i });
    expect(screen.getAllByRole("radio")).toHaveLength(3);
    for (const label of ["System", "Light", "Dark"]) {
      expect(screen.getByRole("radio", { name: label })).toBeInTheDocument();
    }
    // Belongs to the group, not just visually nearby.
    expect(group).toContainElement(screen.getByRole("radio", { name: "System" }));
  });

  it("only one option is checked at a time", () => {
    renderApp();
    fireEvent.click(screen.getByRole("radio", { name: "Light" }));
    const checked = screen.getAllByRole("radio").filter((r) => (r as HTMLInputElement).checked);
    expect(checked).toHaveLength(1);
    expect(checked[0]).toHaveAccessibleName("Light");
  });
});
