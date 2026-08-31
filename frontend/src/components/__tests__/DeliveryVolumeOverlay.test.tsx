import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { DeliveryVolumeOverlay } from "../DeliveryVolumeOverlay";
import type { DeliveryVolumePoint } from "@/lib/types";

const mockDeliveryData: DeliveryVolumePoint[] = [
  {
    date: "2025-08-01",
    traded_quantity: 1000000,
    delivery_quantity: 450000,
    delivery_pct: 45.0,
    delivery_ma_5d: 46.2,
    delivery_ma_20d: 44.8,
    volume_ma_20d: 950000,
    is_institutional_accumulation: false,
  },
  {
    date: "2025-08-02",
    traded_quantity: 2500000,
    delivery_quantity: 1750000,
    delivery_pct: 70.0,
    delivery_ma_5d: 52.0,
    delivery_ma_20d: 48.0,
    volume_ma_20d: 980000,
    is_institutional_accumulation: true,
  },
];

describe("DeliveryVolumeOverlay", () => {
  it("renders delivery volume studio with summary KPIs and SVG interactive chart", () => {
    render(
      <DeliveryVolumeOverlay
        data={mockDeliveryData}
        symbol="RELIANCE"
        companyName="Reliance Industries Ltd"
      />
    );

    expect(screen.getByTestId("delivery-volume-overlay")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: /NSE Delivery Volume & Institutional Accumulation Studio/i,
      })
    ).toBeInTheDocument();
    expect(screen.getAllByText(/70\.0/i)[0]).toBeInTheDocument(); // Latest delivery %
    expect(screen.getAllByText(/48\.0/i)[0]).toBeInTheDocument(); // 20d MA
    expect(screen.getByText(/1 Sessions/i)).toBeInTheDocument(); // Accumulation days
  });

  it("toggles between chart view and accessible table audit", () => {
    render(
      <DeliveryVolumeOverlay
        data={mockDeliveryData}
        symbol="RELIANCE"
        companyName="Reliance Industries Ltd"
      />
    );

    const toggleBtn = screen.getByRole("button", { name: /Show Tabular Audit/i });
    fireEvent.click(toggleBtn);

    // Table should now be visible
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByText("10,00,000")).toBeInTheDocument();
    expect(screen.getByText("25,00,000")).toBeInTheDocument();

    // Toggle back
    const backBtn = screen.getByRole("button", { name: /Show Interactive Chart/i });
    fireEvent.click(backBtn);
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("renders empty state when data is empty", () => {
    render(
      <DeliveryVolumeOverlay
        data={[]}
        symbol="RELIANCE"
        companyName="Reliance Industries Ltd"
      />
    );

    expect(screen.getByTestId("delivery-volume-empty")).toBeInTheDocument();
  });
});
