import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { KeyboardShortcutHelp } from "@/components/ui/KeyboardShortcutHelp";

describe("Phase 2 Navigation & Keyboard Shortcuts", () => {
  it("renders keyboard shortcut cheatsheet when open", () => {
    render(<KeyboardShortcutHelp isOpen={true} onClose={() => {}} />);
    expect(screen.getByText("Terminal Keyboard Shortcuts")).toBeInTheDocument();
    expect(screen.getByText("⌘K / Ctrl+K")).toBeInTheDocument();
    expect(screen.getByText("G then S")).toBeInTheDocument();
  });

  it("does not render cheatsheet when closed", () => {
    const { container } = render(<KeyboardShortcutHelp isOpen={false} onClose={() => {}} />);
    expect(container.firstChild).toBeNull();
  });
});
