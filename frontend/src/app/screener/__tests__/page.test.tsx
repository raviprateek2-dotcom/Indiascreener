/**
 * The screener page's own logic -- BUILD_PLAN.md Prompt 4's UI.
 *
 * RuleBuilder is tested separately, and the backend's evaluator is tested
 * heavily. What lives only in this file, and was untested until now, is
 * the wiring between them: `queryToRules` (the reverse of
 * `ruleToCondition`, used to load a preset or a shared link) and the
 * `ranQuery` state that keeps export and share pointed at the query which
 * produced the rows on screen.
 *
 * That second one is the reason this file exists. Export sends a query to
 * the server, which re-runs it; if the page sent the *current* form
 * instead of the one that was run, someone would look at a table of 12
 * companies, press Export, and open a file listing a different 40. There
 * is no error in that path -- both queries are valid -- so nothing would
 * ever surface it. It has to be pinned by a test or not at all.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import ScreenerPage from "../page";
import { SessionProvider } from "@/components/SessionProvider";
import type { ScreenerRunResult, User } from "@/lib/types";

const mocks = vi.hoisted(() => ({
  fetchCurrentUser: vi.fn(),
  fetchScreenerMetrics: vi.fn(),
  fetchScreenerPresets: vi.fn(),
  runScreen: vi.fn(),
  exportScreen: vi.fn(),
  shareScreen: vi.fn(),
  fetchSharedScreen: vi.fn(),
}));

vi.mock("@/lib/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/session")>();
  return { ...actual, ...mocks };
});

const SIGNED_IN_USER: User = {
  id: "1",
  email: "trader@example.com",
  is_active: true,
  email_verified: true,
  is_admin: false,
  handle: null,
  created_at: "2026-08-01T00:00:00Z",
  subscription_tier: "free",
  subscription_expires_at: null,
  trial_used_at: null,
  effective_tier: "free",
};

const REGISTRY = {
  metrics: [
    { name: "pe", display_name: "P/E ratio", unit: "x", category: "valuation" },
    { name: "roe", display_name: "Return on equity", unit: "%", category: "profitability" },
  ],
  operators: ["lt", "gt", "between"],
};

function runResult(overrides: Partial<ScreenerRunResult> = {}): ScreenerRunResult {
  return {
    results: [{ symbol: "ZQA", name: "ZQ Alpha Ltd", close: 110, pe: 22.5, roe: 18 }],
    total_matched: 1,
    returned: 1,
    snapshot_refreshed_at: "2026-08-04T13:30:00Z",
    disclaimer: "Informational only.",
    empty_state_hint: null,
    ...overrides,
  };
}

function condition(metric: string, operator: string, value: number | number[]) {
  return { type: "condition", metric, operator, value };
}

function renderScreenerPage() {
  return render(
    <SessionProvider>
      <ScreenerPage />
    </SessionProvider>,
  );
}

/** Renders and waits for the metric registry, without which nothing shows. */
async function renderPage() {
  const view = renderScreenerPage();
  await screen.findByLabelText(/^metric$/i);
  return view;
}

async function runWith(value: string) {
  fireEvent.change(screen.getByLabelText(/^value/i), { target: { value } });
  fireEvent.click(screen.getByRole("button", { name: /run screen/i }));
  await screen.findByRole("heading", { name: /match/i });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchCurrentUser.mockResolvedValue(SIGNED_IN_USER);
  mocks.fetchScreenerMetrics.mockResolvedValue(REGISTRY);
  mocks.fetchScreenerPresets.mockResolvedValue([]);
  mocks.runScreen.mockResolvedValue(runResult());
  mocks.exportScreen.mockResolvedValue(new Blob(["symbol\n"]));
  mocks.shareScreen.mockResolvedValue({
    share_slug: "abc123",
    name: "Shared screen",
    type: "fundamental",
  });
  // The page reads ?share= on mount; without this a test that set it
  // would leak into the next one.
  window.history.replaceState({}, "", "/screener");
  // jsdom implements neither, and the export path calls both.
  globalThis.URL.createObjectURL = vi.fn(() => "blob:stub");
  globalThis.URL.revokeObjectURL = vi.fn();
  // Downloading is a synthetic anchor click. jsdom has no navigation, so
  // letting it through prints a "Not implemented" error that looks like a
  // failure in the run output while nothing is actually wrong. What the
  // test cares about is which query reached exportScreen.
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
});

// --------------------------------------------------------------------------
// Export and share act on what's displayed
// --------------------------------------------------------------------------

describe("export and share use the query that produced the results", () => {
  it("exports the run query, not rules edited since the run", async () => {
    await renderPage();
    await runWith("30");

    // The person keeps fiddling after looking at the results -- the
    // ordinary thing to do, and the moment the two could diverge.
    fireEvent.change(screen.getByLabelText(/^value/i), { target: { value: "10" } });
    fireEvent.click(screen.getByRole("button", { name: /export csv/i }));

    await waitFor(() => expect(mocks.exportScreen).toHaveBeenCalled());
    expect(mocks.exportScreen).toHaveBeenCalledWith(
      { type: "group", logic: "AND", conditions: [condition("pe", "lt", 30)] },
      "csv",
    );
  });

  it("shares the run query, not rules edited since the run", async () => {
    await renderPage();
    await runWith("30");

    fireEvent.change(screen.getByLabelText(/^value/i), { target: { value: "10" } });
    fireEvent.click(screen.getByRole("button", { name: /^share$/i }));
    fireEvent.change(screen.getByLabelText(/^name$/i), { target: { value: "My screen" } });
    fireEvent.click(screen.getByRole("button", { name: /create link/i }));

    await screen.findByText(/shareable link/i);
    expect(mocks.shareScreen).toHaveBeenCalledWith(
      expect.objectContaining({
        query: { type: "group", logic: "AND", conditions: [condition("pe", "lt", 30)] },
      }),
    );
  });

  it("puts the returned slug in the link, not the name it was saved under", async () => {
    await renderPage();
    await runWith("30");
    fireEvent.click(screen.getByRole("button", { name: /^share$/i }));
    fireEvent.change(screen.getByLabelText(/^name$/i), { target: { value: "My screen" } });
    fireEvent.click(screen.getByRole("button", { name: /create link/i }));
    expect(await screen.findByText(/\/screener\?share=abc123$/)).toBeInTheDocument();
  });

  it("sends is_public: false when the publish checkbox is left unchecked", async () => {
    // Regression guard: a signed-in user's default share stays private.
    await renderPage();
    await runWith("30");
    fireEvent.click(screen.getByRole("button", { name: /^share$/i }));
    fireEvent.change(screen.getByLabelText(/^name$/i), { target: { value: "Private screen" } });
    fireEvent.click(screen.getByRole("button", { name: /create link/i }));

    await screen.findByText(/shareable link/i);
    expect(mocks.shareScreen).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Private screen", is_public: false }),
    );
  });

  it("sends is_public: true when the publish checkbox is checked", async () => {
    await renderPage();
    await runWith("30");
    fireEvent.click(screen.getByRole("button", { name: /^share$/i }));
    fireEvent.change(screen.getByLabelText(/^name$/i), { target: { value: "Public screen" } });
    fireEvent.click(screen.getByLabelText(/make this public/i));
    fireEvent.click(screen.getByRole("button", { name: /create link/i }));

    await screen.findByText(/shareable link/i);
    expect(mocks.shareScreen).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Public screen", is_public: true }),
    );
  });

  it("disables the publish checkbox for a signed-out visitor", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(null);
    await renderPage();
    await runWith("30");
    fireEvent.click(screen.getByRole("button", { name: /^share$/i }));

    expect(screen.getByLabelText(/sign in to publish/i)).toBeDisabled();
  });
});

// --------------------------------------------------------------------------
// queryToRules
// --------------------------------------------------------------------------

describe("loading a query back into the builder", () => {
  it("round-trips a flat query, including both bounds of a 'between'", async () => {
    mocks.fetchScreenerPresets.mockResolvedValue([
      {
        slug: "value",
        name: "Value",
        description: "Cheap and profitable",
        type: "fundamental",
        query: {
          type: "group",
          logic: "AND",
          conditions: [condition("pe", "between", [10, 20])],
        },
      },
    ]);
    await renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Value" }));
    expect(screen.getByLabelText(/^from/i)).toHaveValue(10);
    expect(screen.getByLabelText(/^to/i)).toHaveValue(20);
  });

  it("shows no rules at all rather than a partial view of a nested query", async () => {
    // Flattening would put a set of rules on screen that isn't the query
    // the person just loaded -- and pressing Run would then quietly
    // replace their query with the flattened one. Showing an empty
    // builder is the honest failure.
    mocks.fetchScreenerPresets.mockResolvedValue([
      {
        slug: "nested",
        name: "Nested",
        description: "Has a subgroup",
        type: "fundamental",
        query: {
          type: "group",
          logic: "AND",
          conditions: [
            condition("pe", "lt", 30),
            { type: "group", logic: "OR", conditions: [condition("roe", "gt", 15)] },
          ],
        },
      },
    ]);
    await renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Nested" }));
    // One blank rule, not two rules with the subgroup silently dropped.
    expect(screen.getByLabelText(/^value/i)).toHaveValue(null);
    expect(screen.queryByRole("button", { name: /remove rule/i })).not.toBeInTheDocument();
  });

  it("carries the preset's OR through to the combiner", async () => {
    mocks.fetchScreenerPresets.mockResolvedValue([
      {
        slug: "either",
        name: "Either",
        description: "Any of these",
        type: "fundamental",
        query: {
          type: "group",
          logic: "OR",
          conditions: [condition("pe", "lt", 30), condition("roe", "gt", 15)],
        },
      },
    ]);
    await renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Either" }));
    expect(screen.getByLabelText(/match any rule/i)).toBeChecked();
    expect(screen.getByLabelText(/match all rules/i)).not.toBeChecked();
  });

  it("clears the previous results when a preset is loaded", async () => {
    // Otherwise the table from the old query sits underneath the new
    // rules, reading as though those rules produced it.
    mocks.fetchScreenerPresets.mockResolvedValue([
      {
        slug: "value",
        name: "Value",
        description: "Cheap",
        type: "fundamental",
        query: { type: "group", logic: "AND", conditions: [condition("pe", "lt", 15)] },
      },
    ]);
    await renderPage();
    await runWith("30");

    fireEvent.click(screen.getByRole("button", { name: "Value" }));
    expect(screen.queryByRole("heading", { name: /match/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /export csv/i })).not.toBeInTheDocument();
  });
});

// --------------------------------------------------------------------------
// Shared links
// --------------------------------------------------------------------------

describe("arriving on a shared link", () => {
  it("runs the shared query without waiting to be asked", async () => {
    window.history.replaceState({}, "", "/screener?share=abc123");
    mocks.fetchSharedScreen.mockResolvedValue({
      name: "A shared screen",
      type: "fundamental",
      query: { type: "group", logic: "AND", conditions: [condition("roe", "gt", 15)] },
      is_preset: false,
    });
    await renderPage();

    await screen.findByRole("heading", { name: /match/i });
    expect(mocks.runScreen).toHaveBeenCalledWith(
      expect.objectContaining({
        query: { type: "group", logic: "AND", conditions: [condition("roe", "gt", 15)] },
      }),
    );
    // And the rules are visible, so the recipient can see what was shared
    // rather than just its output.
    expect(screen.getByLabelText(/^value/i)).toHaveValue(15);
  });

  it("says the link failed instead of rendering an empty screener", async () => {
    window.history.replaceState({}, "", "/screener?share=gone");
    mocks.fetchSharedScreen.mockRejectedValue(new Error("404"));
    await renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent(/shared screen couldn't be loaded/i);
  });

  it("does not fetch a shared screen when there is no share parameter", async () => {
    await renderPage();
    expect(mocks.fetchSharedScreen).not.toHaveBeenCalled();
  });
});

// --------------------------------------------------------------------------
// Failure states
// --------------------------------------------------------------------------

describe("when things go wrong", () => {
  it("refuses to run rather than offering a builder it can't validate", async () => {
    // The registry is the single source of allowed metrics (rule 3
    // carried into the UI). Without it, a rule builder would be guessing.
    mocks.fetchScreenerMetrics.mockRejectedValue(new Error("boom"));
    renderScreenerPage();

    expect(await screen.findByRole("alert")).toHaveTextContent(/metric list couldn't be loaded/i);
    expect(screen.queryByLabelText(/^metric$/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /run screen/i })).not.toBeInTheDocument();
  });

  it("catches an empty value locally instead of sending it", async () => {
    await renderPage();
    fireEvent.click(screen.getByRole("button", { name: /run screen/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/enter a number/i);
    expect(mocks.runScreen).not.toHaveBeenCalled();
  });

  it("surfaces the server's reason when a run fails", async () => {
    mocks.runScreen.mockRejectedValue(new Error("Unknown metric: 'zz'"));
    await renderPage();
    fireEvent.change(screen.getByLabelText(/^value/i), { target: { value: "30" } });
    fireEvent.click(screen.getByRole("button", { name: /run screen/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/unknown metric/i);
  });

  it("distinguishes no matches from a broken screen", async () => {
    // Zero results is a real, useful answer on a universe of 100
    // companies. It must not read like a failure.
    mocks.runScreen.mockResolvedValue(runResult({ results: [], total_matched: 0, returned: 0 }));
    await renderPage();
    await runWith("1");

    expect(screen.getByText(/no company matches those rules/i)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

// --------------------------------------------------------------------------
// Standing obligations
// --------------------------------------------------------------------------

describe("standing obligations", () => {
  it("shows the informational-only disclaimer", async () => {
    // CLAUDE.md rule 4: every screening or signal-showing page carries it.
    await renderPage();
    expect(screen.getByText(/not investment advice/i)).toBeInTheDocument();
  });

  it("offers only metrics the evaluator accepts", async () => {
    // The dropdown is generated from the server's registry, so it cannot
    // offer something parse_query would reject.
    await renderPage();
    const options = Array.from(
      screen.getByLabelText<HTMLSelectElement>(/^metric$/i).options,
      (o) => o.value,
    );
    expect(options).toEqual(["pe", "roe"]);
  });

  it("hides the combiner until there is something to combine", async () => {
    await renderPage();
    expect(screen.queryByLabelText(/match all rules/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /add a rule/i }));
    expect(screen.getByLabelText(/match all rules/i)).toBeInTheDocument();
  });
});

describe("mobile bottom-sheet filter drawer (Prompt 19)", () => {
  const realMatchMedia = window.matchMedia;

  beforeEach(() => {
    // Reports a match for the mobile breakpoint query specifically --
    // useIsMobile's own query -- so isMobile reads true, same as a
    // narrow real viewport would produce.
    window.matchMedia = ((query: string) => ({
      matches: query.includes("max-width"),
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })) as typeof window.matchMedia;
  });

  afterEach(() => {
    window.matchMedia = realMatchMedia;
  });

  it("shows a Filters trigger, unlike the desktop layout", async () => {
    renderScreenerPage();
    expect(await screen.findByRole("button", { name: /^filters$/i })).toBeInTheDocument();
  });

  it("keeps the rule builder unreachable by role until the sheet is actually open", async () => {
    renderScreenerPage();
    await screen.findByRole("button", { name: /^filters$/i });
    // The dialog itself isn't open yet -- real browsers hide a
    // `<dialog>` with no `open` attribute outright (UA stylesheet
    // `display: none`), which is why the sheet's own open state, not
    // DOM presence, is the real guarantee: only one RuleBuilder
    // instance exists either way, never two independently-stateful
    // copies.
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens the sheet and reaches the same rule builder inside it", async () => {
    renderScreenerPage();
    fireEvent.click(await screen.findByRole("button", { name: /^filters$/i }));
    expect(await screen.findByLabelText(/^metric$/i)).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: /filters/i })).toBeInTheDocument();
  });

  it("labels the trigger with the current rule count", async () => {
    renderScreenerPage();
    fireEvent.click(await screen.findByRole("button", { name: /^filters$/i }));
    await screen.findByLabelText(/^metric$/i);
    fireEvent.click(screen.getByRole("button", { name: /add a rule/i }));
    expect(await screen.findByRole("button", { name: /filters \(2\)/i })).toBeInTheDocument();
  });
});
