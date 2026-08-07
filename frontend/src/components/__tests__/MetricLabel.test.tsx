import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { MetricLabel } from "../MetricLabel";

const mocks = vi.hoisted(() => ({
  fetchGlossaryTerm: vi.fn(),
}));

vi.mock("@/lib/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/session")>();
  return { ...actual, ...mocks };
});

const PE_TERM = {
  term: "P/E Ratio",
  slug: "pe",
  short_definition: "Price divided by earnings per share.",
  long_explanation: "A way of relating a company's price to its profit.",
  category: "valuation",
  disclaimer: "Informational only.",
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("MetricLabel", () => {
  it("shows the visible label text by default", () => {
    mocks.fetchGlossaryTerm.mockResolvedValue(PE_TERM);
    render(<MetricLabel metric="pe" label="P/E" />);
    expect(screen.getByText("P/E")).toBeInTheDocument();
  });

  it("does not fetch the definition until the popover is opened", () => {
    mocks.fetchGlossaryTerm.mockResolvedValue(PE_TERM);
    render(<MetricLabel metric="pe" label="P/E" />);
    expect(mocks.fetchGlossaryTerm).not.toHaveBeenCalled();
  });

  it("fetches and shows the definition on first open", async () => {
    mocks.fetchGlossaryTerm.mockResolvedValue(PE_TERM);
    render(<MetricLabel metric="pe" label="P/E" />);

    fireEvent.click(screen.getByRole("button", { name: "Definition of P/E" }));
    expect(mocks.fetchGlossaryTerm).toHaveBeenCalledWith("pe");

    expect(
      await screen.findByText("Price divided by earnings per share."),
    ).toBeInTheDocument();
    // The long explanation renders inline rather than behind a link to a
    // page that doesn't exist yet -- see MetricLabel's own doc comment.
    expect(
      screen.getByText("A way of relating a company's price to its profit."),
    ).toBeInTheDocument();
  });

  it("does not refetch on a second open -- one request per mount", async () => {
    mocks.fetchGlossaryTerm.mockResolvedValue(PE_TERM);
    render(<MetricLabel metric="pe" label="P/E" />);
    const trigger = screen.getByRole("button", { name: "Definition of P/E" });

    fireEvent.click(trigger); // open
    await screen.findByText("Price divided by earnings per share.");
    fireEvent.click(trigger); // close
    fireEvent.click(trigger); // open again

    await waitFor(() => expect(mocks.fetchGlossaryTerm).toHaveBeenCalledTimes(1));
  });

  it("shows an error, and allows a retry, when the fetch fails", async () => {
    mocks.fetchGlossaryTerm.mockRejectedValueOnce(new Error("network down"));
    mocks.fetchGlossaryTerm.mockResolvedValueOnce(PE_TERM);
    render(<MetricLabel metric="pe" label="P/E" />);
    const trigger = screen.getByRole("button", { name: "Definition of P/E" });

    fireEvent.click(trigger);
    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn't load/i);

    fireEvent.click(trigger); // close
    fireEvent.click(trigger); // reopen -- should retry, not remember the failure
    expect(
      await screen.findByText("Price divided by earnings per share."),
    ).toBeInTheDocument();
    expect(mocks.fetchGlossaryTerm).toHaveBeenCalledTimes(2);
  });

  it("with showLabel=false, hides the visible text but keeps the accessible name", () => {
    mocks.fetchGlossaryTerm.mockResolvedValue(PE_TERM);
    render(<MetricLabel metric="pe" label="P/E" showLabel={false} />);
    expect(screen.queryByText("P/E")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Definition of P/E" }),
    ).toBeInTheDocument();
  });
});
