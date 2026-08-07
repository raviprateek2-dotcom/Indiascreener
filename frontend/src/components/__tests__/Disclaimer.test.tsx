import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Disclaimer } from "../Disclaimer";

describe("Disclaimer", () => {
  it("renders the required informational-only language", () => {
    render(<Disclaimer />);
    expect(
      screen.getByText(/for informational and educational purposes only/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/not investment advice/i)).toBeInTheDocument();
  });

  it("renders an overriding text instead of the default, when given one", () => {
    render(<Disclaimer text="Capital gains figures are not tax advice." />);
    expect(screen.getByText(/not tax advice/i)).toBeInTheDocument();
    expect(
      screen.queryByText(/for informational and educational purposes only/i),
    ).not.toBeInTheDocument();
  });
});
