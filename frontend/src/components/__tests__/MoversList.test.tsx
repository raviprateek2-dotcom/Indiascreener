import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MoversList } from "../MoversList";
import type { Mover } from "@/lib/types";

function mover(overrides: Partial<Mover> = {}): Mover {
  return {
    symbol: "ZQA",
    name: "ZQ Alpha Ltd",
    close: 100,
    day_change_pct: 5.2,
    ...overrides,
  };
}

describe("MoversList", () => {
  it("renders gainers and losers with direction carried by Delta", () => {
    render(
      <MoversList
        gainers={[mover({ symbol: "ZQUP", name: "ZQ Up Ltd", day_change_pct: 5.2 })]}
        losers={[mover({ symbol: "ZQDOWN", name: "ZQ Down Ltd", day_change_pct: -4.1 })]}
        rankedFrom={2}
        total={2}
      />,
    );
    // Delta gives colour, arrow and an aria-label -- not colour alone.
    expect(screen.getByLabelText(/up 5\.20 percent/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/down 4\.10 percent/i)).toBeInTheDocument();
  });

  it("links each mover to its company page", () => {
    render(
      <MoversList gainers={[mover()]} losers={[]} rankedFrom={1} total={1} />,
    );
    expect(screen.getByRole("link", { name: "ZQ Alpha Ltd" })).toHaveAttribute(
      "href",
      "/company/ZQA",
    );
  });

  it("discloses when not every company could be ranked", () => {
    render(<MoversList gainers={[mover()]} losers={[]} rankedFrom={94} total={100} />);
    expect(screen.getByText(/ranked from 94 of 100/i)).toBeInTheDocument();
  });

  it("stays quiet when every company was ranked", () => {
    render(<MoversList gainers={[mover()]} losers={[]} rankedFrom={100} total={100} />);
    expect(screen.queryByText(/ranked from/i)).not.toBeInTheDocument();
  });

  it("keeps the backend's worst-first ordering for losers", () => {
    render(
      <MoversList
        gainers={[]}
        losers={[
          mover({ symbol: "ZQWORST", name: "ZQ Worst Ltd", day_change_pct: -9.0 }),
          mover({ symbol: "ZQMILD", name: "ZQ Mild Ltd", day_change_pct: -1.0 }),
        ]}
        rankedFrom={2}
        total={2}
      />,
    );
    const items = screen.getAllByRole("listitem");
    expect(within(items[0]).getByText("ZQ Worst Ltd")).toBeInTheDocument();
  });

  it("renders a real empty state per column rather than a blank list", () => {
    render(<MoversList gainers={[]} losers={[]} rankedFrom={0} total={0} />);
    expect(screen.getByText(/no gainers could be ranked/i)).toBeInTheDocument();
    expect(screen.getByText(/no losers could be ranked/i)).toBeInTheDocument();
  });
});
