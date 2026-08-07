import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { Popover } from "../Popover";

function renderPopover(onOpenChange?: (open: boolean) => void) {
  return render(
    <div>
      <Popover trigger={<span>i</span>} triggerLabel="Definition of P/E" onOpenChange={onOpenChange}>
        <p>Price to earnings.</p>
      </Popover>
      <button type="button">Elsewhere on the page</button>
    </div>,
  );
}

describe("Popover", () => {
  it("is closed by default, with aria-expanded false", () => {
    renderPopover();
    const trigger = screen.getByRole("button", { name: "Definition of P/E" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Price to earnings.")).not.toBeInTheDocument();
  });

  it("is a real, keyboard-reachable button -- not a title attribute", () => {
    renderPopover();
    const trigger = screen.getByRole("button", { name: "Definition of P/E" });
    expect(trigger.tagName).toBe("BUTTON");
    expect(trigger).not.toHaveAttribute("title");
    trigger.focus();
    expect(trigger).toHaveFocus();
  });

  it("opens on click and reflects it in aria-expanded", () => {
    renderPopover();
    const trigger = screen.getByRole("button", { name: "Definition of P/E" });
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Price to earnings.")).toBeInTheDocument();
  });

  it("links the open panel to the trigger via aria-describedby, not title", () => {
    renderPopover();
    const trigger = screen.getByRole("button", { name: "Definition of P/E" });
    fireEvent.click(trigger);
    const describedBy = trigger.getAttribute("aria-describedby");
    expect(describedBy).toBeTruthy();
    expect(document.getElementById(describedBy as string)).toHaveTextContent(
      "Price to earnings.",
    );
  });

  it("closes on Escape and returns focus to the trigger", () => {
    renderPopover();
    const trigger = screen.getByRole("button", { name: "Definition of P/E" });
    fireEvent.click(trigger);
    expect(screen.getByText("Price to earnings.")).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByText("Price to earnings.")).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveFocus();
  });

  it("closes on a click outside the panel -- works on touch too, since mobile browsers synthesize mousedown after a tap", () => {
    renderPopover();
    fireEvent.click(screen.getByRole("button", { name: "Definition of P/E" }));
    expect(screen.getByText("Price to earnings.")).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByRole("button", { name: "Elsewhere on the page" }));
    expect(screen.queryByText("Price to earnings.")).not.toBeInTheDocument();
  });

  it("does not close when the click is inside the panel itself", () => {
    renderPopover();
    fireEvent.click(screen.getByRole("button", { name: "Definition of P/E" }));
    fireEvent.mouseDown(screen.getByText("Price to earnings."));
    expect(screen.getByText("Price to earnings.")).toBeInTheDocument();
  });

  it("has a visible close control, not just Escape/outside-click -- for touch users who don't know either shortcut", () => {
    renderPopover();
    fireEvent.click(screen.getByRole("button", { name: "Definition of P/E" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByText("Price to earnings.")).not.toBeInTheDocument();
  });

  it("notifies onOpenChange on every real transition", () => {
    const onOpenChange = vi.fn();
    renderPopover(onOpenChange);
    onOpenChange.mockClear(); // drop the initial mount call with `false`

    const trigger = screen.getByRole("button", { name: "Definition of P/E" });
    fireEvent.click(trigger);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);

    fireEvent.click(trigger);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });
});
