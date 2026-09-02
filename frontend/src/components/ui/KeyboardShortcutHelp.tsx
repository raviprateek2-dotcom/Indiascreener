"use client";

import React from "react";
import { Button } from "@/components/Button";

export interface KeyboardShortcutHelpProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUT_GROUPS = [
  {
    title: "Global & Search",
    items: [
      { key: "⌘K / Ctrl+K", desc: "Open global command center & search" },
      { key: "Shift + T", desc: "Toggle theme (Dark / Light / System)" },
      { key: "?", desc: "Toggle this keyboard shortcuts cheat sheet" },
      { key: "Esc", desc: "Close active modal, drawer, or search palette" },
    ],
  },
  {
    title: "Navigation (Press 'G' then letter)",
    items: [
      { key: "G then M", desc: "Go to Markets Overview" },
      { key: "G then S", desc: "Go to Stock Screener" },
      { key: "G then W", desc: "Go to Personal Watchlist" },
      { key: "G then P", desc: "Go to Portfolio Tracker" },
      { key: "G then C", desc: "Go to Peer Comparison Studio" },
      { key: "G then D", desc: "Go to Community Screens" },
    ],
  },
  {
    title: "Data Tables & Grids",
    items: [
      { key: "Tab / Shift+Tab", desc: "Navigate interactive table columns and buttons" },
      { key: "Enter / Space", desc: "Sort column or activate selected row action" },
    ],
  },
];

export function KeyboardShortcutHelp({ isOpen, onClose }: KeyboardShortcutHelpProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-base/80 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-border/80 bg-surface p-6 shadow-xl flex flex-col gap-5 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border/50 pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent/15 text-accent font-mono font-bold text-xs">
              ⌘
            </span>
            <h3 id="shortcuts-title" className="font-display text-base font-bold text-text-primary">
              Terminal Keyboard Shortcuts
            </h3>
          </div>
          <Button variant="ghost" size="xs" onClick={onClose} aria-label="Close shortcuts dialog">
            ✕
          </Button>
        </div>

        <div className="flex flex-col gap-6">
          {SHORTCUT_GROUPS.map((grp) => (
            <div key={grp.title} className="flex flex-col gap-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-text-secondary">
                {grp.title}
              </h4>
              <div className="flex flex-col divide-y divide-border/30 rounded-lg border border-border/60 bg-surface-muted/50 overflow-hidden">
                {grp.items.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                  >
                    <span className="text-text-primary">{item.desc}</span>
                    <kbd className="inline-flex items-center rounded border border-border/80 bg-elevated px-2 py-0.5 font-mono text-[11px] font-semibold text-text-primary shadow-xs">
                      {item.key}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-border/40 text-[11px] text-text-muted">
          <span>Press <kbd className="font-mono bg-elevated px-1 py-0.5 rounded border border-border text-text-primary">Esc</kbd> or click outside to dismiss</span>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Got it
          </Button>
        </div>
      </div>
    </div>
  );
}
