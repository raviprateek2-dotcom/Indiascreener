"use client";

/**
 * The first floating-disclosure primitive in the codebase (Prompt 8
 * Slice C — see docs/PROMPT8_PLAN.md's <MetricLabel> requirements: "a
 * small info affordance… not a jarring native browser tooltip").
 *
 * Portals to `document.body` with `position: fixed` coordinates computed
 * from the trigger's real screen position, rather than an inline
 * absolutely-positioned child. `<MetricLabel>` is meant to sit inside
 * horizontally-scrolling tables (FinancialsTable, CompareTable), and a
 * panel positioned relative to an `overflow-x: auto` ancestor would
 * either clip against that ancestor's bounds or scroll away independently
 * of the trigger. Portalling sidesteps both.
 *
 * Requirements this satisfies (native browser `title` tooltips fail all
 * four): a real `<button>`, keyboard-reachable and focus-visible;
 * `aria-expanded` reflecting real state; content linked by
 * `aria-describedby`, not `title`; works on touch (click/tap opens,
 * there is no hover-only path); Escape closes and returns focus to the
 * trigger; a visible close affordance for touch users who don't know
 * "tap outside" closes it.
 *
 * Not a generic dropdown/menu: no arrow-key roving, no list semantics.
 * Built for "one button opens one block of descriptive content" — Slice
 * C's whole requirement. A future list-semantics use case is a different
 * component.
 */

import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";

const PANEL_WIDTH = 288; // matches w-72
const VIEWPORT_MARGIN = 12;

type PopoverProps = {
  /** Visible content of the trigger button (e.g. an info glyph). */
  trigger: ReactNode;
  /** Accessible name for the trigger button — read by screen readers
   * even though `trigger` itself may be a bare glyph. */
  triggerLabel: string;
  children: ReactNode;
  className?: string;
  /**
   * Fires whenever the panel opens or closes, including the close-on-
   * outside-click and Escape paths. Exists so a consumer can lazily fetch
   * the panel's content on first open (see MetricLabel) without Popover
   * itself knowing anything about data fetching.
   */
  onOpenChange?: (open: boolean) => void;
};

export function Popover({
  trigger,
  triggerLabel,
  children,
  className = "",
  onOpenChange,
}: PopoverProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  // Ref, not a dependency, so passing an inline arrow function doesn't
  // force the [open] effect below to depend on the caller's render —
  // only a real open/close transition should fire it. Written in a
  // layout effect (unconditional, no dep array, so it runs after every
  // render) rather than directly in the render body: React flags a
  // direct write as unsafe (a thrown-away render would still have
  // mutated the ref), and a layout effect still finishes — synchronously,
  // before paint — ahead of the passive [open] effect below that reads
  // it, so the ordering guarantee this pattern needs is unaffected.
  const onOpenChangeRef = useRef(onOpenChange);
  useEffect(() => {
    onOpenChangeRef.current = onOpenChange;
  });

  useEffect(() => {
    onOpenChangeRef.current?.(open);
  }, [open]);

  const reposition = useCallback(() => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const left = Math.min(
      Math.max(rect.left, VIEWPORT_MARGIN),
      window.innerWidth - PANEL_WIDTH - VIEWPORT_MARGIN,
    );
    setCoords({ top: rect.bottom + 6, left });
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    buttonRef.current?.focus();
  }, []);

  const toggle = useCallback(() => {
    setOpen((prev) => {
      const next = !prev;
      if (next) reposition();
      return next;
    });
  }, [reposition]);

  useEffect(() => {
    if (!open) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }
    // `mousedown`, not `pointerdown`: virtually every mobile browser
    // dispatches a synthetic mousedown after a real tap (unless the
    // target calls preventDefault on touchstart, which neither the
    // trigger button nor the panel does here), so this closes on touch
    // too without depending on PointerEvent, which has uneven support
    // across test environments.
    function onMouseDown(event: MouseEvent) {
      const target = event.target as Node;
      if (buttonRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      setOpen(false);
    }
    function onReposition() {
      reposition();
    }

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onMouseDown);
    window.addEventListener("scroll", onReposition, true);
    window.addEventListener("resize", onReposition);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("scroll", onReposition, true);
      window.removeEventListener("resize", onReposition);
    };
  }, [open, close, reposition]);

  return (
    <span className={`relative inline-flex ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-describedby={open ? panelId : undefined}
        aria-label={triggerLabel}
        className="inline-flex items-center justify-center rounded-full text-text-secondary transition-colors hover:text-text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
      >
        {trigger}
      </button>

      {open && coords
        ? createPortal(
            <div
              ref={panelRef}
              id={panelId}
              style={{ position: "fixed", top: coords.top, left: coords.left, width: PANEL_WIDTH }}
              className="z-50 rounded-2xl border border-border/80 bg-surface/95 backdrop-blur-md p-4 text-xs text-text-primary shadow-2xl animate-fade-in"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">{children}</div>
                <button
                  type="button"
                  onClick={close}
                  aria-label="Close"
                  className="shrink-0 text-label uppercase text-text-secondary transition-colors hover:text-text-primary"
                >
                  ✕
                </button>
              </div>
            </div>,
            document.body,
          )
        : null}
    </span>
  );
}
