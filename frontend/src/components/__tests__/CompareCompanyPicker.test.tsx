import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { CompareCompanyPicker } from "../CompareCompanyPicker";

const mocks = vi.hoisted(() => ({
  fetchCompanyList: vi.fn(),
  push: vi.fn(),
}));

vi.mock("@/lib/session", () => ({
  fetchCompanyList: mocks.fetchCompanyList,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
}));

const COMPANIES = [
  { symbol: "TCS", name: "Tata Consultancy Services Ltd.", industry: "Information Technology" },
  { symbol: "INFY", name: "Infosys Ltd.", industry: "Information Technology" },
  { symbol: "WIPRO", name: "Wipro Ltd.", industry: "Information Technology" },
  { symbol: "HDFCBANK", name: "HDFC Bank Ltd.", industry: "Financial Services" },
];

describe("CompareCompanyPicker", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.fetchCompanyList.mockResolvedValue({ companies: COMPANIES });
  });

  it("renders selected symbols and badges", async () => {
    render(<CompareCompanyPicker currentSymbols={["TCS", "INFY"]} />);

    expect(screen.getByText("Selected Companies (2/4)")).toBeInTheDocument();
    expect(screen.getByText("TCS")).toBeInTheDocument();
    expect(screen.getByText("INFY")).toBeInTheDocument();
  });

  it("allows removing a symbol", () => {
    render(<CompareCompanyPicker currentSymbols={["TCS", "INFY"]} />);

    const removeTcs = screen.getByRole("button", { name: "Remove TCS from comparison" });
    fireEvent.click(removeTcs);

    expect(mocks.push).toHaveBeenCalledWith("/compare?symbols=INFY");
  });

  it("searches and selects a company from autocomplete", async () => {
    render(<CompareCompanyPicker currentSymbols={["TCS"]} />);
    await waitFor(() => expect(mocks.fetchCompanyList).toHaveBeenCalled());

    const input = screen.getByPlaceholderText(/type symbol or company name/i);
    fireEvent.change(input, { target: { value: "INF" } });

    const options = await screen.findAllByRole("option");
    expect(options[0]).toHaveTextContent("INFY");
    fireEvent.click(options[0]);

    expect(mocks.push).toHaveBeenCalledWith("/compare?symbols=TCS%2CINFY");
  });

  it("applies preset pair when clicked", () => {
    render(<CompareCompanyPicker currentSymbols={[]} />);

    const itPreset = screen.getByRole("button", { name: "IT Leaders" });
    fireEvent.click(itPreset);

    expect(mocks.push).toHaveBeenCalledWith("/compare?symbols=TCS%2CINFY%2CWIPRO");
  });
});
