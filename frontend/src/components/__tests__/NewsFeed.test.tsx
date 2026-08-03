import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { NewsFeed } from "../NewsFeed";
import { makeNewsArticle } from "@/test/fixtures";

describe("NewsFeed", () => {
  it("renders the headline, date, source and summary as published", () => {
    render(<NewsFeed news={[makeNewsArticle()]} />);
    expect(
      screen.getByText("ZQ Test Industries reports Q1 results"),
    ).toBeInTheDocument();
    expect(screen.getByText("15 Jul 2026")).toBeInTheDocument();
    expect(screen.getByText("Example Wire")).toBeInTheDocument();
    expect(screen.getByText(/revenue rose year on year/i)).toBeInTheDocument();
  });

  it("links out to the source with noopener, denying it a handle back", () => {
    render(<NewsFeed news={[makeNewsArticle()]} />);
    const link = screen.getByRole("link", {
      name: "ZQ Test Industries reports Q1 results",
    });
    expect(link).toHaveAttribute("href", "https://example.com/zqtest-q1");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"));
  });

  it("still shows the headline when no source URL exists", () => {
    render(<NewsFeed news={[makeNewsArticle({ source_url: null })]} />);
    expect(
      screen.getByText("ZQ Test Industries reports Q1 results"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("omits the summary entirely rather than rendering an empty paragraph", () => {
    render(<NewsFeed news={[makeNewsArticle({ summary: null })]} />);
    expect(
      screen.queryByText(/revenue rose year on year/i),
    ).not.toBeInTheDocument();
  });

  it("carries a machine-readable date for the published time", () => {
    const { container } = render(<NewsFeed news={[makeNewsArticle()]} />);
    const time = container.querySelector("time");
    expect(time).toHaveAttribute("dateTime", "2026-07-15T09:30:00");
  });

  it("renders an empty state when no news has been ingested", () => {
    render(<NewsFeed news={[]} />);
    expect(screen.getByText(/no news has been ingested/i)).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
