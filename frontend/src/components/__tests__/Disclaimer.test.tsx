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
});
