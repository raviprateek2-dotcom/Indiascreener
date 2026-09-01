import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CompoundAlertModal } from "../CompoundAlertModal";
import { makeCompany } from "@/test/fixtures";

describe("CompoundAlertModal Component", () => {
  const company = makeCompany();

  it("does not render when isOpen is false", () => {
    const { container } = render(
      <CompoundAlertModal
        company={company}
        isOpen={false}
        onClose={vi.fn()}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("renders modal header, presets, active conditions, and dispatch channels when open", () => {
    render(
      <CompoundAlertModal
        company={company}
        isOpen={true}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText("Multi-Condition Smart Alert")).toBeInTheDocument();
    expect(screen.getByText(/1-Click Intelligent Presets/i)).toBeInTheDocument();
    expect(screen.getByText("Value & RSI Oversold")).toBeInTheDocument();
    expect(screen.getByText("52-Week High Breakout")).toBeInTheDocument();
    expect(screen.getByText("Telegram Bot")).toBeInTheDocument();
    expect(screen.getByText("WhatsApp")).toBeInTheDocument();
  });

  it("applies a preset template when clicked", () => {
    render(
      <CompoundAlertModal
        company={company}
        isOpen={true}
        onClose={vi.fn()}
      />,
    );

    const presetBtn = screen.getByText("Promoter Open Market Buying");
    fireEvent.click(presetBtn);

    const nameInput = screen.getByLabelText("Alert Name") as HTMLInputElement;
    expect(nameInput.value).toContain("Promoter Open Market Buying");
  });

  it("adds and removes conditions dynamically", () => {
    render(
      <CompoundAlertModal
        company={company}
        isOpen={true}
        onClose={vi.fn()}
      />,
    );

    const addBtn = screen.getByText("+ Add Condition");
    fireEvent.click(addBtn);

    const removeBtns = screen.getAllByLabelText("Remove condition");
    expect(removeBtns.length).toBe(3);

    fireEvent.click(removeBtns[0]);
    expect(screen.getAllByLabelText("Remove condition").length).toBe(2);
  });

  it("executes simulated dispatch and renders latency badge", async () => {
    render(
      <CompoundAlertModal
        company={company}
        isOpen={true}
        onClose={vi.fn()}
      />,
    );

    const testBtn = screen.getByText("⚡ Test Dispatch");
    fireEvent.click(testBtn);

    await waitFor(() => {
      expect(screen.getByText(/Dispatch Simulation Succeeded/i)).toBeInTheDocument();
      expect(screen.getByText(/Latency:/i)).toBeInTheDocument();
    });
  });

  it("saves the alert rule and calls onSaveSuccess", async () => {
    const handleSaveSuccess = vi.fn();
    const handleClose = vi.fn();

    render(
      <CompoundAlertModal
        company={company}
        isOpen={true}
        onClose={handleClose}
        onSaveSuccess={handleSaveSuccess}
      />,
    );

    const saveBtn = screen.getByText("Save Alert");
    fireEvent.click(saveBtn);

    expect(screen.getByText(/Alert Saved!/i)).toBeInTheDocument();
    expect(handleSaveSuccess).toHaveBeenCalled();
  });
});
