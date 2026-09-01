import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { CasAutoImporterModal } from "../CasAutoImporterModal";

describe("CasAutoImporterModal Component", () => {
  it("renders modal dialog when isOpen is true", () => {
    render(
      <CasAutoImporterModal
        isOpen={true}
        onClose={vi.fn()}
        onImportComplete={vi.fn()}
      />
    );

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByLabelText(/Close CAS Importer/i)).toBeInTheDocument();
  });

  it("does not render when isOpen is false", () => {
    render(
      <CasAutoImporterModal
        isOpen={false}
        onClose={vi.fn()}
        onImportComplete={vi.fn()}
      />
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("calls onClose when close button or Escape key is pressed", () => {
    const onClose = vi.fn();
    render(
      <CasAutoImporterModal
        isOpen={true}
        onClose={onClose}
        onImportComplete={vi.fn()}
      />
    );

    const closeBtn = screen.getByLabelText(/Close CAS Importer/i);
    fireEvent.click(closeBtn);
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
