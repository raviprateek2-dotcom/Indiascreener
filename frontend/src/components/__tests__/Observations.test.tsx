import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Observations } from "../Observations";

describe("Observations", () => {
  it("renders each observation as a plain bullet", () => {
    render(
      <Observations
        observations={[
          "ROCE above 20% in each of the last 3 financial years (2023-2024, 2024-2025, 2025-2026).",
          "Promoter holding 74.2%, of which 0.0% pledged.",
        ]}
        roceThresholdPct={20}
      />,
    );
    expect(
      screen.getByText(/ROCE above 20% in each of the last 3 financial years/),
    ).toBeInTheDocument();
    expect(screen.getByText(/Promoter holding 74.2%/)).toBeInTheDocument();
  });

  it("states plainly that these are mechanical, not analysis", () => {
    render(<Observations observations={["Revenue grew year-on-year in each of the last 3 years."]} roceThresholdPct={20} />);
    expect(screen.getByText(/not analysis or opinion/i)).toBeInTheDocument();
  });

  it("names the ROCE threshold used, so it's never a silent number", () => {
    render(<Observations observations={["ROCE above 20% ..."]} roceThresholdPct={25} />);
    expect(screen.getByText(/25%/)).toBeInTheDocument();
  });

  it("renders nothing when there are no observations", () => {
    const { container } = render(<Observations observations={[]} roceThresholdPct={20} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("never renders scoring, rating or buy/sell/hold language", () => {
    render(
      <Observations
        observations={[
          "ROCE above 20% in each of the last 3 financial years (2023-2024, 2024-2025, 2025-2026).",
          "Promoter holding 74.2%, of which 0.0% pledged.",
          "Debt-to-equity 2.40 — above the Information Technology median of 0.30.",
        ]}
        roceThresholdPct={20}
      />,
    );
    const body = document.body.textContent ?? "";
    expect(body).not.toMatch(/\b(buy|sell|hold|score|rating|recommend)\b/i);
  });

  it("does not group observations into separate positive/negative lists", () => {
    const { container } = render(
      <Observations
        observations={["Revenue grew year-on-year in each of the last 3 years."]}
        roceThresholdPct={20}
      />,
    );
    // Exactly one list -- no "pros" / "cons" split into two containers.
    expect(container.querySelectorAll("ul")).toHaveLength(1);
  });
});
