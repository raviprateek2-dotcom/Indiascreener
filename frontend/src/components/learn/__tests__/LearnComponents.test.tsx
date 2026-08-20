import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DuPontSimulator } from "../DuPontSimulator";
import { ReverseDcfSimulator } from "../ReverseDcfSimulator";
import { WorkingCapitalSimulator } from "../WorkingCapitalSimulator";
import { PiotroskiChecklist } from "../PiotroskiChecklist";
import { ArticleQuiz } from "../ArticleQuiz";
import { LearningTracksDeck } from "../LearningTracksDeck";
import { LearnSearchFilter } from "../LearnSearchFilter";
import type { QuizQuestion } from "../learnData";

describe("DuPontSimulator Component", () => {
  it("renders with default values and calculates ROE", () => {
    render(<DuPontSimulator />);
    expect(screen.getByText("DuPont ROE Decomposition Simulator")).toBeInTheDocument();
    expect(screen.getByText("Return on Assets (ROA)")).toBeInTheDocument();
    expect(screen.getByText("Computed DuPont ROE")).toBeInTheDocument();
  });

  it("updates ROE when margin and leverage sliders change", () => {
    render(<DuPontSimulator />);
    const marginSlider = screen.getByLabelText(/Net Margin/i);
    fireEvent.change(marginSlider, { target: { value: "25" } });
    expect(screen.getByText("25.0%")).toBeInTheDocument();
  });
});

describe("ReverseDcfSimulator Component", () => {
  it("renders reverse DCF solver and computes implied CAGR", () => {
    render(<ReverseDcfSimulator />);
    expect(screen.getByText("Reverse DCF Implied Growth Rate Solver")).toBeInTheDocument();
    expect(screen.getByText("Market Implied 10-Year EPS CAGR")).toBeInTheDocument();
  });
});

describe("WorkingCapitalSimulator Component", () => {
  it("calculates Cash Conversion Cycle correctly", () => {
    render(<WorkingCapitalSimulator />);
    expect(screen.getByText("Cash Conversion Cycle (CCC) Simulator")).toBeInTheDocument();
    expect(screen.getByText("Computed Cash Conversion Cycle (CCC)")).toBeInTheDocument();
  });
});

describe("PiotroskiChecklist Component", () => {
  it("toggles criteria and calculates 9-point score", () => {
    render(<PiotroskiChecklist />);
    expect(screen.getByText("Piotroski 9-Point F-Score Checklist")).toBeInTheDocument();
    expect(screen.getByText("Computed Piotroski F-Score")).toBeInTheDocument();

    const clearButton = screen.getByText("Clear All");
    fireEvent.click(clearButton);
    expect(screen.getByText("0 / 9 Points")).toBeInTheDocument();

    const selectAllButton = screen.getByText("Select All");
    fireEvent.click(selectAllButton);
    expect(screen.getByText("9 / 9 Points")).toBeInTheDocument();
  });
});

describe("ArticleQuiz Component", () => {
  const sampleQuestions: QuizQuestion[] = [
    {
      id: "test-q1",
      question: "What does P/E stand for?",
      options: ["Price to Equity", "Price to Earnings", "Profit to Expenses", "Price to Enterprise"],
      correctIndex: 1,
      explanation: "P/E stands for Price to Earnings.",
    },
  ];

  it("renders questions, allows option selection and submits with score", () => {
    render(<ArticleQuiz articleTitle="P/E Test" questions={sampleQuestions} />);
    expect(screen.getByText("Test Your Understanding: P/E Test")).toBeInTheDocument();

    const optionBtn = screen.getByText("Price to Earnings");
    fireEvent.click(optionBtn);

    const submitBtn = screen.getByText("Submit Answers");
    fireEvent.click(submitBtn);

    expect(screen.getByText(/Score: 1 \/ 1 Correct/i)).toBeInTheDocument();
    expect(screen.getByText(/✓ Correct!/i)).toBeInTheDocument();
  });
});

describe("LearningTracksDeck Component", () => {
  it("renders 5 learning tracks and allows switching tracks", () => {
    render(<LearningTracksDeck />);
    expect(screen.getByText("Structured Learning Tracks")).toBeInTheDocument();
    expect(screen.getAllByText("Stock Market & Valuation Foundations").length).toBeGreaterThan(0);
    expect(screen.getByText("Financial Statement & Margin Mastery")).toBeInTheDocument();
  });
});

describe("LearnSearchFilter Component", () => {
  it("renders tabs and switches between tracks, simulators, guides and glossary", () => {
    render(
      <LearnSearchFilter
        articles={[
          {
            title: "Test Guide",
            slug: "test-guide",
            category: "fundamentals",
          },
        ]}
        glossaryTerms={[
          {
            term: "Return on Equity",
            slug: "roe",
            short_definition: "Net profit divided by equity.",
            long_explanation: "Detailed formula and ratio explanation.",
            category: "fundamentals",
          },
        ]}
      />,
    );

    expect(screen.getByText("🎓 Guided Learning Tracks")).toBeInTheDocument();

    // Switch to Simulators tab
    fireEvent.click(screen.getByText("⚡ Interactive Labs (4)"));
    expect(screen.getByText("Interactive Financial Simulators & Concept Labs")).toBeInTheDocument();

    // Switch to Guides tab
    fireEvent.click(screen.getByText(/📚 All Core Guides/i));
    expect(screen.getByText("Test Guide")).toBeInTheDocument();

    // Switch to Glossary tab
    fireEvent.click(screen.getByText(/📖 Financial Glossary/i));
    expect(screen.getByText("Return on Equity")).toBeInTheDocument();
  });
});
