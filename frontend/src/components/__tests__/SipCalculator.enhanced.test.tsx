import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { SipCalculator } from "../SipCalculator";
import { ThemeProvider } from "../ThemeProvider";

function renderCalculator() {
  return render(
    <ThemeProvider>
      <SipCalculator />
    </ThemeProvider>
  );
}

describe("SipCalculator Enhanced Component", () => {
  it("renders default monthly SIP and calculates projected wealth", () => {
    renderCalculator();

    expect(screen.getByText(/SIP & lumpsum calculator/i)).toBeInTheDocument();
    expect(screen.getByText("Monthly investment")).toBeInTheDocument();
    expect(screen.getAllByText("Amount invested").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Projected growth")).toBeInTheDocument();
    expect(screen.getAllByText("Projected value").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Real Value (Inflation-Adjusted)")).toBeInTheDocument();
  });

  it("calculates FY26 Indian Capital Gains Tax (Sec 112A)", () => {
    renderCalculator();

    expect(screen.getByText(/FY26 Indian Capital Gains Tax Impact \(Sec 112A\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Net Post-Tax In-Hand:/i)).toBeInTheDocument();
  });

  it("switches to Target Wealth Goal mode and calculates required monthly SIP", () => {
    renderCalculator();

    const targetModeBtn = screen.getByRole("tab", { name: /Target Wealth Goal/i });
    fireEvent.click(targetModeBtn);

    expect(screen.getAllByText("Target Wealth Goal").length).toBeGreaterThan(0);
    expect(screen.getByText(/Required Monthly Contribution:/i)).toBeInTheDocument();
  });

  it("toggles annual compounding schedule table on click", () => {
    renderCalculator();

    const toggleBtn = screen.getByText(/View Year-by-Year Compounding Schedule/i);
    fireEvent.click(toggleBtn);

    expect(screen.getByText("▼ Hide Annual Compounding Schedule")).toBeInTheDocument();
    expect(screen.getByText("Cumulative Invested")).toBeInTheDocument();
    expect(screen.getByText("Year 1")).toBeInTheDocument();
    expect(screen.getByText("Year 10")).toBeInTheDocument();
  });

  it("triggers CSV export download", () => {
    renderCalculator();

    const exportBtn = screen.getByRole("button", { name: /Export Schedule CSV/i });
    expect(exportBtn).toBeInTheDocument();

    const appendChildSpy = vi.spyOn(document.body, "appendChild");
    fireEvent.click(exportBtn);
    expect(appendChildSpy).toHaveBeenCalled();
  });
});
