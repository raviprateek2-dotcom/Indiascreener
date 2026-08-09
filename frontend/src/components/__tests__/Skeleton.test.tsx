import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { Skeleton, SkeletonLines } from "../Skeleton";

describe("Skeleton", () => {
  it("is hidden from assistive tech -- it carries no information of its own", () => {
    const { container } = render(<Skeleton />);
    const el = container.firstChild as HTMLElement;
    expect(el).toHaveAttribute("aria-hidden", "true");
    expect(el).toHaveAttribute("role", "presentation");
  });

  it("uses the pulsing-gradient animation, not a spinner", () => {
    const { container } = render(<Skeleton />);
    expect((container.firstChild as HTMLElement).className).toContain("animate-pulse");
  });

  it("accepts a custom size class to mirror the shape being loaded", () => {
    const { container } = render(<Skeleton className="h-10 w-1/2" />);
    const el = container.firstChild as HTMLElement;
    expect(el.className).toContain("h-10");
    expect(el.className).toContain("w-1/2");
  });
});

describe("SkeletonLines", () => {
  it("renders the requested number of lines", () => {
    const { container } = render(<SkeletonLines count={4} />);
    expect(container.querySelectorAll('[role="presentation"]')).toHaveLength(4);
  });

  it("defaults to 3 lines", () => {
    const { container } = render(<SkeletonLines />);
    expect(container.querySelectorAll('[role="presentation"]')).toHaveLength(3);
  });
});
