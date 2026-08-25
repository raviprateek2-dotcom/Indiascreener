import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import AboutPage from "../page";

describe("AboutPage", () => {
  it("renders a methodology section explaining the forensic scores", () => {
    render(<AboutPage />);
    const heading = screen.getByRole("heading", { name: /how we calculate/i });
    expect(heading).toHaveAttribute("id", "methodology-heading");
  });

  it("names all three forensic scores by name", () => {
    render(<AboutPage />);
    expect(screen.getByText(/Altman Z/)).toBeInTheDocument();
    expect(screen.getByText(/Beneish M/)).toBeInTheDocument();
    expect(screen.getByText(/Piotroski F/)).toBeInTheDocument();
  });
});
