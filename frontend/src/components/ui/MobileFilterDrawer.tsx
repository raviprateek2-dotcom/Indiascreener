"use client";

import React, { useEffect } from "react";
import { Button } from "@/components/Button";

export interface MobileFilterDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  activeCount?: number;
  onApply?: () => void;
  onReset?: () => void;
  children: React.ReactNode;
}

export function MobileFilterDrawer({
  isOpen,
  onClose,
  title = "Filter & Sort Criteria",
  activeCount = 0,
  onApply,
  onReset,
  children,
}: MobileFilterDrawerProps) {
  // Lock body scroll when open
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 lg:hidden animate-fade-in">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-base/80 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-up sheet */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="mobile-filter-title"
        className="fixed inset-x-0 bottom-0 z-50 max-h-[85vh] rounded-t-2xl border-t border-border bg-surface shadow-2xl flex flex-col justify-between overflow-hidden animate-slide-in"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border/60 px-5 py-4 shrink-0 bg-surface">
          <div className="flex items-center gap-2">
            <h3
              id="mobile-filter-title"
              className="font-display text-base font-bold text-text-primary"
            >
              {title}
            </h3>
            {activeCount > 0 && (
              <span className="flex h-5 items-center justify-center rounded-full bg-accent/20 px-2 text-[11px] font-bold text-accent">
                {activeCount} active
              </span>
            )}
          </div>
          <Button variant="ghost" size="xs" onClick={onClose} aria-label="Close filter drawer">
            ✕
          </Button>
        </div>

        {/* Filter Body (Scrollable) */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {children}
        </div>

        {/* Footer Actions */}
        <div className="border-t border-border/60 bg-surface-muted/90 p-4 px-5 flex items-center justify-between gap-3 shrink-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {onReset && (
            <Button variant="outline" size="sm" onClick={onReset}>
              Reset All
            </Button>
          )}
          <Button
            variant="primary"
            size="md"
            className="flex-1"
            onClick={() => {
              onApply?.();
              onClose();
            }}
          >
            Apply Filters {activeCount > 0 ? `(${activeCount})` : ""}
          </Button>
        </div>
      </div>
    </div>
  );
}
