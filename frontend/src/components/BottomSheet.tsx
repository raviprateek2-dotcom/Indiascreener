"use client";

/**
 * Bottom-sheet drawer — BUILD_PLAN_V2 Prompt 19's mobile filter drawer.
 *
 * Built on the native `<dialog>` element rather than a hand-rolled
 * fixed-position `<div>`: `showModal()` gives focus trapping, an
 * Escape-to-close handler, and inert background content for free —
 * exactly the "keyboard reachability... focus management in modals and
 * drawers" bar Prompt 19.9's accessibility pass asks for, satisfied by
 * the platform rather than reimplemented and hoped-correct.
 *
 * Backdrop click is the one thing `<dialog>` doesn't give for free
 * (clicking `::backdrop` doesn't close it by default) — added
 * explicitly by checking the click landed on the dialog element itself
 * (the backdrop), not on anything inside it.
 */

import { useEffect, useRef } from "react";

export function BottomSheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
      aria-label={title}
      className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[85vh] w-full max-w-none flex-col rounded-t-lg border-t border-border bg-surface p-0 backdrop:bg-base/70 open:flex"
    >
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="text-card-heading text-text-primary">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="rounded px-2 py-1 text-text-secondary transition-colors hover:text-text-primary"
        >
          ✕
        </button>
      </div>
      <div className="overflow-y-auto p-4">{children}</div>
    </dialog>
  );
}
