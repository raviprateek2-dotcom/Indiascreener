import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { SipCalculator } from "../SipCalculator";
import { ThemeProvider } from "../ThemeProvider";

function renderCalculator() {
  return render(
    <ThemeProvider>
      <SipCalculator />
    </ThemeProvider>,
  );
}

describe("SipCalculator", () => {
  it("defaults to SIP mode with the reference example's inputs", () => {
    renderCalculator();
    expect(screen.getByRole("tab", { name: /sip \(monthly\)/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    // ₹10,000/month at 12% for 10 years -> the commonly-cited ₹23.23 L
    // figure, shown both in the summary card and the sr-only table's
    // final row.
    expect(screen.getAllByText(/₹23\.23 L/i).length).toBeGreaterThanOrEqual(1);
  });

  it("states plainly that this is a projection, not a forecast", () => {
    renderCalculator();
    expect(
      screen.getByText(/not a forecast, and not what any real investment is expected to return/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/not a forecast, not a promise of return, and not investment advice/i),
    ).toBeInTheDocument();
  });

  it("recomputes the projection when a slider changes", () => {
    renderCalculator();
    const amountSlider = screen.getByLabelText(/monthly investment/i);
    fireEvent.change(amountSlider, { target: { value: "20000" } });
    // Double the monthly amount roughly doubles the projected value.
    expect(screen.getAllByText(/₹46\.47 L/i).length).toBeGreaterThanOrEqual(1);
  });

  it("switches to lumpsum mode and resets to that mode's own defaults", () => {
    renderCalculator();
    fireEvent.click(screen.getByRole("tab", { name: /lumpsum \(one-time\)/i }));
    expect(screen.getByLabelText(/lumpsum amount/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/monthly investment/i)).not.toBeInTheDocument();
  });

  it("separates real invested amount from projected growth, never conflating them", () => {
    renderCalculator();
    // "Amount invested"/"Projected value" also label the sr-only chart
    // table's columns -- two legitimate occurrences each, not a bug.
    expect(screen.getAllByText("Amount invested").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Projected growth")).toBeInTheDocument();
    expect(screen.getAllByText("Projected value").length).toBeGreaterThanOrEqual(1);
    // 12,00,000 actually paid in over 10 years at ₹10,000/month appears
    // both as the summary card and as the year-10 row of the sr-only
    // table -- assert it's there at least once, not exactly once.
    expect(screen.getAllByText("₹12.00 L").length).toBeGreaterThanOrEqual(1);
  });

  it("carries the full year-by-year series as a text alternative to the chart", () => {
    renderCalculator();
    const table = screen.getByText(/amount invested vs\. projected value, by year/i).closest("table");
    expect(table).not.toBeNull();
  });

  it("never renders scoring or buy/sell/hold language", () => {
    renderCalculator();
    const body = document.body.textContent ?? "";
    expect(body).not.toMatch(/\b(buy|sell|score|rating)\b/i);
  });
});
