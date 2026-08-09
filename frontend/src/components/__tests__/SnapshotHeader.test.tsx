import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { SnapshotHeader } from "../SnapshotHeader";
import { SessionProvider } from "../SessionProvider";
import { makeCompany } from "@/test/fixtures";

// SnapshotHeader now renders KeyMetricsHeader (Prompt 18c), a client
// island that calls useSession -- every render needs a SessionProvider
// ancestor, same as CompanyActions.test.tsx. A signed-out visitor is
// the simplest case and is all these identity/price tests care about.
const mocks = vi.hoisted(() => ({ fetchCurrentUser: vi.fn() }));

vi.mock("@/lib/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/session")>();
  return { ...actual, ...mocks };
});

function renderHeader(company = makeCompany()) {
  return render(
    <SessionProvider>
      <SnapshotHeader company={company} />
    </SessionProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchCurrentUser.mockResolvedValue(null);
});

describe("SnapshotHeader", () => {
  it("renders identity and price", async () => {
    renderHeader();
    expect(screen.getByText("ZQ Test Industries")).toBeInTheDocument();
    expect(screen.getByText("ZQTEST")).toBeInTheDocument();
    expect(screen.getByText("₹3,500.50")).toBeInTheDocument();
    // The key-metrics tiles themselves are KeyMetricsHeader's own
    // responsibility (see KeyMetricsHeader.test.tsx) -- this just checks
    // the fixture's key_metrics render somewhere on the page.
    expect(await screen.findByText("ROCE")).toBeInTheDocument();
  });

  it("shows a gain with a direction cue, not colour alone", () => {
    renderHeader();
    expect(screen.getByLabelText(/up 1\.22 percent/i)).toBeInTheDocument();
  });

  it("degrades gracefully when the day change is unavailable", () => {
    const company = makeCompany();
    company.snapshot.day_change_abs = null;
    company.snapshot.day_change_pct = null;
    renderHeader(company);
    expect(screen.getByText(/day change unavailable/i)).toBeInTheDocument();
  });

  it("omits an exchange badge the company isn't listed on", () => {
    renderHeader(makeCompany({ exchange_bse: null }));
    expect(screen.getByText("NSE")).toBeInTheDocument();
    expect(screen.queryByText("BSE")).not.toBeInTheDocument();
  });
});
