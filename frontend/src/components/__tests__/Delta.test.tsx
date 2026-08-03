import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Delta } from "../Delta";

describe("Delta", () => {
  it("renders a positive value with an up arrow and aria-label, not color alone", () => {
    render(<Delta value={2.34} />);
    expect(screen.getByText(/▲/)).toBeInTheDocument();
    expect(screen.getByText(/\+2\.34%/)).toBeInTheDocument();
    expect(screen.getByLabelText(/up 2\.34 percent/i)).toBeInTheDocument();
  });

  it("renders a negative value with a down arrow and aria-label", () => {
    render(<Delta value={-1.5} />);
    expect(screen.getByText(/▼/)).toBeInTheDocument();
    expect(screen.getByText(/-1\.50%/)).toBeInTheDocument();
    expect(screen.getByLabelText(/down 1\.50 percent/i)).toBeInTheDocument();
  });

  it("renders zero as neutral with no arrow or sign", () => {
    render(<Delta value={0} />);
    expect(screen.getByLabelText(/unchanged/i)).toBeInTheDocument();
    expect(screen.queryByText(/▲|▼/)).not.toBeInTheDocument();
  });

  it("supports absolute format without a percent suffix", () => {
    render(<Delta value={12.5} format="absolute" />);
    expect(screen.getByText(/\+12\.50(?!%)/)).toBeInTheDocument();
  });
});
