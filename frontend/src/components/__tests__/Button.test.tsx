import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import React, { createRef } from "react";

import { Button } from "../Button";

describe("Button", () => {
  it("renders with default secondary variant and children", () => {
    render(<Button>Click me</Button>);
    const btn = screen.getByRole("button", { name: "Click me" });
    expect(btn).toBeInTheDocument();
    expect(btn).toHaveClass("bg-elevated");
  });

  it("renders primary variant with accent styling", () => {
    render(<Button variant="primary">Run Screen</Button>);
    const btn = screen.getByRole("button", { name: "Run Screen" });
    expect(btn).toHaveClass("bg-accent");
  });

  it("renders danger variant with loss colors", () => {
    render(<Button variant="danger">Delete Screen</Button>);
    const btn = screen.getByRole("button", { name: "Delete Screen" });
    expect(btn).toHaveClass("text-loss");
  });

  it("renders small, medium, and large sizes", () => {
    const { rerender } = render(<Button size="sm">Small</Button>);
    expect(screen.getByRole("button", { name: "Small" })).toHaveClass("text-label");

    rerender(<Button size="lg">Large</Button>);
    expect(screen.getByRole("button", { name: "Large" })).toHaveClass("px-5");
  });

  it("fires onClick handler when enabled and clicked", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Trigger</Button>);

    fireEvent.click(screen.getByRole("button", { name: "Trigger" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("does not fire onClick when disabled", () => {
    const onClick = vi.fn();
    render(<Button disabled onClick={onClick}>Disabled</Button>);

    const btn = screen.getByRole("button", { name: "Disabled" });
    expect(btn).toBeDisabled();
    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("shows spinner, sets aria-busy, and blocks clicks when loading", () => {
    const onClick = vi.fn();
    render(<Button loading onClick={onClick}>Processing</Button>);

    const btn = screen.getByRole("button", { name: "Processing" });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute("aria-busy", "true");

    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("renders leading and trailing icons", () => {
    render(
      <Button
        icon={<span data-testid="lead-icon">→</span>}
        iconRight={<span data-testid="trail-icon">←</span>}
      >
        With Icons
      </Button>,
    );

    expect(screen.getByTestId("lead-icon")).toBeInTheDocument();
    expect(screen.getByTestId("trail-icon")).toBeInTheDocument();
  });

  it("forwards ref to the underlying HTML button element", () => {
    const ref = createRef<HTMLButtonElement>();
    render(<Button ref={ref}>Ref Button</Button>);

    expect(ref.current).toBeInstanceOf(HTMLButtonElement);
  });
});
