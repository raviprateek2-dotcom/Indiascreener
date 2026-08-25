import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ExportExcelButton } from "../ExportExcelButton";
import { toast } from "sonner";

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe("ExportExcelButton", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders with compact and full labels", () => {
    const { rerender } = render(<ExportExcelButton symbol="TCS" variant="compact" />);
    expect(screen.getByText("Excel Model (.xlsx)")).toBeInTheDocument();

    rerender(<ExportExcelButton symbol="TCS" variant="full" />);
    expect(screen.getByText("10Y Financial Model (.xlsx)")).toBeInTheDocument();
  });

  it("triggers Excel download and shows success toast on successful API response", async () => {
    const mockBlob = new Blob(["test excel content"], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      blob: vi.fn().mockResolvedValue(mockBlob),
    });

    const createObjectURLMock = vi.fn().mockReturnValue("blob:http://localhost:3000/mock-url");
    const revokeObjectURLMock = vi.fn();
    window.URL.createObjectURL = createObjectURLMock;
    window.URL.revokeObjectURL = revokeObjectURLMock;
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    render(<ExportExcelButton symbol="RELIANCE" />);

    const btn = screen.getByRole("button", { name: /Download 10-Year Financial Model/i });
    fireEvent.click(btn);

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        "/api/backend/companies/RELIANCE/export/excel",
        { method: "GET" }
      );
      expect(clickSpy).toHaveBeenCalled();
      expect(toast.success).toHaveBeenCalledWith(
        "10Y Financial Model for RELIANCE downloaded successfully"
      );
    });
  });

  it("shows error toast when API response fails", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
    });

    render(<ExportExcelButton symbol="UNKNOWN" />);

    const btn = screen.getByRole("button", { name: /Download 10-Year Financial Model/i });
    fireEvent.click(btn);

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(
        "Failed to generate financial model (500)"
      );
    });
  });
});
