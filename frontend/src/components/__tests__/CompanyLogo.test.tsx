import { describe, expect, it } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { CompanyLogo } from "../CompanyLogo";

describe("CompanyLogo", () => {
  it("renders an img pointing to the primary backend logo endpoint", () => {
    render(<CompanyLogo symbol="TCS" name="Tata Consultancy Services" size={32} />);
    const img = screen.getByRole("img", { name: /Tata Consultancy Services logo/i });
    expect(img).toBeInTheDocument();
    expect(img).toHaveAttribute("src", "/api/backend/logos/TCS.png");
    expect(img).toHaveAttribute("width", "32");
    expect(img).toHaveAttribute("height", "32");
  });

  it("falls back to secondary CDN url when primary logo fails to load", () => {
    render(<CompanyLogo symbol="INFY" name="Infosys" size={24} />);
    const img = screen.getByRole("img", { name: /Infosys logo/i });
    expect(img).toHaveAttribute("src", "/api/backend/logos/INFY.png");

    fireEvent.error(img);

    expect(img).toHaveAttribute(
      "src",
      "https://assets-netstorage.groww.in/stock-assets/logos/GSTKINFY.png"
    );
  });

  it("falls back to harmonic colored initial avatar when secondary CDN also fails", () => {
    render(<CompanyLogo symbol="RELIANCE" name="Reliance Industries" size={40} />);
    const img = screen.getByRole("img", { name: /Reliance Industries logo/i });

    // Fail tier 1 -> moves to tier 2
    fireEvent.error(img);
    expect(img).toHaveAttribute(
      "src",
      "https://assets-netstorage.groww.in/stock-assets/logos/GSTKRELIANCE.png"
    );

    // Fail tier 2 -> moves to tier 3 avatar
    fireEvent.error(img);

    const avatar = screen.getByRole("img", { name: /Reliance Industries logo/i });
    expect(avatar.tagName).toBe("SPAN");
    expect(avatar).toHaveTextContent("RE");
  });

  it("applies custom className and custom size dimensions", () => {
    const { container } = render(
      <CompanyLogo symbol="HDFCBANK" size={48} className="custom-shadow" />
    );
    const wrapper = container.firstChild as HTMLElement;
    expect(wrapper).toHaveClass("custom-shadow");
    expect(wrapper).toHaveStyle({ width: "48px", height: "48px" });
  });

  it("gracefully falls back to initials for non-standard or symbol-only inputs", () => {
    render(<CompanyLogo symbol="TATAMOTORS" size={20} />);
    const img = screen.getByRole("img", { name: /TATAMOTORS logo/i });
    expect(img).toHaveAttribute("src", "/api/backend/logos/TATAMOTORS.png");

    fireEvent.error(img);
    fireEvent.error(img);

    expect(screen.getByText("TA")).toBeInTheDocument();
  });
});

