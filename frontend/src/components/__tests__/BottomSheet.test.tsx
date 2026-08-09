import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { BottomSheet } from "../BottomSheet";

describe("BottomSheet", () => {
  it("renders its content and title when open", () => {
    render(
      <BottomSheet open onClose={() => {}} title="Filters">
        <p>Filter controls go here</p>
      </BottomSheet>,
    );
    expect(screen.getByText("Filters")).toBeInTheDocument();
    expect(screen.getByText("Filter controls go here")).toBeInTheDocument();
  });

  it("calls onClose when the close button is clicked", () => {
    const onClose = vi.fn();
    render(
      <BottomSheet open onClose={onClose} title="Filters">
        <p>Content</p>
      </BottomSheet>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("calls onClose on the native cancel event (Escape)", () => {
    const onClose = vi.fn();
    render(
      <BottomSheet open onClose={onClose} title="Filters">
        <p>Content</p>
      </BottomSheet>,
    );
    const dialog = screen.getByText("Content").closest("dialog") as HTMLDialogElement;
    fireEvent(dialog, new Event("cancel", { cancelable: true }));
    expect(onClose).toHaveBeenCalled();
  });

  it("labels the dialog for assistive tech", () => {
    render(
      <BottomSheet open onClose={() => {}} title="Filters">
        <p>Content</p>
      </BottomSheet>,
    );
    expect(screen.getByRole("dialog", { name: "Filters" })).toBeInTheDocument();
  });
});
