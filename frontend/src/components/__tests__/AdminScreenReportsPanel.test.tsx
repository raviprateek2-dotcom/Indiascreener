import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { AdminScreenReportsPanel } from "../AdminScreenReportsPanel";
import type { ScreenReport } from "@/lib/types";

function report(overrides: Partial<ScreenReport> = {}): ScreenReport {
  return {
    id: 1,
    screen_id: "screen-1",
    screen_name: "Quality compounders",
    share_slug: "abc123",
    reason: "This is spam.",
    created_at: "2026-08-10T00:00:00Z",
    status: "pending",
    ...overrides,
  };
}

const noop = () => {};

describe("AdminScreenReportsPanel", () => {
  it("shows loading skeleton", () => {
    render(
      <AdminScreenReportsPanel
        reports={null}
        loading
        error={null}
        busyId={null}
        actionError={null}
        onTakedown={noop}
        onDismiss={noop}
      />,
    );
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("shows an error message", () => {
    render(
      <AdminScreenReportsPanel
        reports={null}
        loading={false}
        error="Couldn't load reports."
        busyId={null}
        actionError={null}
        onTakedown={noop}
        onDismiss={noop}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(/couldn't load reports/i);
  });

  it("shows an empty-queue message", () => {
    render(
      <AdminScreenReportsPanel
        reports={[]}
        loading={false}
        error={null}
        busyId={null}
        actionError={null}
        onTakedown={noop}
        onDismiss={noop}
      />,
    );
    expect(screen.getByText(/no pending reports/i)).toBeInTheDocument();
  });

  it("renders a fallback for a report whose screen was hard-deleted", () => {
    render(
      <AdminScreenReportsPanel
        reports={[report({ screen_name: null, share_slug: null })]}
        loading={false}
        error={null}
        busyId={null}
        actionError={null}
        onTakedown={noop}
        onDismiss={noop}
      />,
    );
    expect(screen.getByText(/deleted — screen-1/i)).toBeInTheDocument();
  });

  it("dismiss calls back immediately, no confirm step", () => {
    const onDismiss = vi.fn();
    render(
      <AdminScreenReportsPanel
        reports={[report()]}
        loading={false}
        error={null}
        busyId={null}
        actionError={null}
        onTakedown={noop}
        onDismiss={onDismiss}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /^dismiss$/i }));
    expect(onDismiss).toHaveBeenCalledWith(1);
  });

  it("take down requires a confirm click before calling back", () => {
    const onTakedown = vi.fn();
    render(
      <AdminScreenReportsPanel
        reports={[report()]}
        loading={false}
        error={null}
        busyId={null}
        actionError={null}
        onTakedown={onTakedown}
        onDismiss={noop}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /^take down$/i }));
    expect(onTakedown).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /^confirm$/i }));
    expect(onTakedown).toHaveBeenCalledWith(1);
  });

  it("take down confirm can be cancelled", () => {
    const onTakedown = vi.fn();
    render(
      <AdminScreenReportsPanel
        reports={[report()]}
        loading={false}
        error={null}
        busyId={null}
        actionError={null}
        onTakedown={onTakedown}
        onDismiss={noop}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /^take down$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^cancel$/i }));

    expect(onTakedown).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /^take down$/i })).toBeInTheDocument();
  });
});
