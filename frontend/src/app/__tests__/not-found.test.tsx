import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import NotFound from "../not-found";

describe("NotFound Page", () => {
  it("renders 404 badge, heading, and recovery navigation links", () => {
    render(<NotFound />);

    expect(screen.getByText("404 Error")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: /page not found/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /explore markets/i })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: /stock screener/i })).toHaveAttribute("href", "/screener");
    expect(screen.getByRole("link", { name: /learning hub/i })).toHaveAttribute("href", "/learn");
  });
});
