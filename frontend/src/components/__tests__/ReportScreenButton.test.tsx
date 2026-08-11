import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { ReportScreenButton } from "../ReportScreenButton";
import { ApiError } from "@/lib/session";

const mocks = vi.hoisted(() => ({
  reportScreen: vi.fn(),
}));

vi.mock("@/lib/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/session")>();
  return { ...actual, ...mocks };
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe("ReportScreenButton", () => {
  it("reveals a reason field on click, disabled submit until something is typed", () => {
    render(<ReportScreenButton slug="abc123" />);
    fireEvent.click(screen.getByRole("button", { name: /^report$/i }));

    const submit = screen.getByRole("button", { name: /submit report/i });
    expect(submit).toBeDisabled();

    fireEvent.change(screen.getByPlaceholderText(/what's wrong/i), {
      target: { value: "This is spam." },
    });
    expect(submit).not.toBeDisabled();
  });

  it("submits the reason and shows a confirmation on success", async () => {
    mocks.reportScreen.mockResolvedValue({ message: "Report submitted for review" });
    render(<ReportScreenButton slug="abc123" />);

    fireEvent.click(screen.getByRole("button", { name: /^report$/i }));
    fireEvent.change(screen.getByPlaceholderText(/what's wrong/i), {
      target: { value: "This is spam." },
    });
    fireEvent.click(screen.getByRole("button", { name: /submit report/i }));

    await waitFor(() => expect(mocks.reportScreen).toHaveBeenCalledWith("abc123", "This is spam."));
    expect(await screen.findByRole("status")).toHaveTextContent(/sent for review/i);
  });

  it("shows an error and stays editable when the report fails", async () => {
    mocks.reportScreen.mockRejectedValue(new ApiError(429, "Too many requests."));
    render(<ReportScreenButton slug="abc123" />);

    fireEvent.click(screen.getByRole("button", { name: /^report$/i }));
    fireEvent.change(screen.getByPlaceholderText(/what's wrong/i), {
      target: { value: "This is spam." },
    });
    fireEvent.click(screen.getByRole("button", { name: /submit report/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/too many requests/i);
    expect(screen.getByRole("button", { name: /submit report/i })).toBeInTheDocument();
  });

  it("cancel collapses the form without submitting", () => {
    render(<ReportScreenButton slug="abc123" />);
    fireEvent.click(screen.getByRole("button", { name: /^report$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^cancel$/i }));

    expect(screen.getByRole("button", { name: /^report$/i })).toBeInTheDocument();
    expect(mocks.reportScreen).not.toHaveBeenCalled();
  });
});
