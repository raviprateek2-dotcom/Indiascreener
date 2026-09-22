import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { Footer } from "../Footer";
import { ThemeProvider } from "../ThemeProvider";

describe("Footer Component", () => {
  it("renders market status, brand logo, and quick links", () => {
    render(
      <ThemeProvider>
        <Footer />
      </ThemeProvider>,
    );

    expect(screen.getByText(/NSE \/ BSE Markets:/i)).toBeInTheDocument();
    expect(screen.getByText(/Popular Stocks:/i)).toBeInTheDocument();
    expect(screen.getByText("RELIANCE")).toBeInTheDocument();
    expect(screen.getByText("TCS")).toBeInTheDocument();
    expect(screen.getByText("Built with precision by Indian investors, for Indian investors ❤️ Made in India, for India 🇮🇳")).toBeInTheDocument();
  });

  it("renders the ThemeToggle in the footer bottom bar", () => {
    render(
      <ThemeProvider>
        <Footer />
      </ThemeProvider>,
    );

    // Theme toggle radio buttons should be in the footer
    expect(screen.getByRole("group", { name: /Colour theme/i })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Light" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Dark" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "System" })).toBeInTheDocument();
  });
});
