"use client";

import React, { useRef, KeyboardEvent } from "react";

export type TabsVariant = "underline" | "pills" | "segment";

export interface TabItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
  disabled?: boolean;
}

export interface TabsProps {
  tabs: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  variant?: TabsVariant;
  className?: string;
  ariaLabel?: string;
}

export function Tabs({
  tabs,
  activeId,
  onChange,
  variant = "underline",
  className = "",
  ariaLabel = "Tabs",
}: TabsProps) {
  const listRef = useRef<HTMLDivElement | null>(null);

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const enabledIndices = tabs
      .map((t, idx) => (!t.disabled ? idx : -1))
      .filter((idx) => idx !== -1);
    const currentEnabledPos = enabledIndices.indexOf(index);

    let nextIndex = -1;
    if (e.key === "ArrowRight") {
      const nextPos = (currentEnabledPos + 1) % enabledIndices.length;
      nextIndex = enabledIndices[nextPos];
    } else if (e.key === "ArrowLeft") {
      const prevPos =
        (currentEnabledPos - 1 + enabledIndices.length) % enabledIndices.length;
      nextIndex = enabledIndices[prevPos];
    } else if (e.key === "Home") {
      nextIndex = enabledIndices[0];
    } else if (e.key === "End") {
      nextIndex = enabledIndices[enabledIndices.length - 1];
    }

    if (nextIndex !== -1) {
      e.preventDefault();
      const targetTab = tabs[nextIndex];
      onChange(targetTab.id);
      const buttons =
        listRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
      buttons?.[nextIndex]?.focus();
    }
  };

  if (variant === "segment") {
    return (
      <div
        ref={listRef}
        role="tablist"
        aria-label={ariaLabel}
        className={`inline-flex rounded-lg border border-border bg-base p-1 gap-1 ${className}`.trim()}
      >
        {tabs.map((tab, idx) => {
          const isActive = tab.id === activeId;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              aria-selected={isActive}
              aria-controls={`tabpanel-${tab.id}`}
              tabIndex={isActive ? 0 : -1}
              disabled={tab.disabled}
              onClick={() => onChange(tab.id)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all press-scale disabled:opacity-40 disabled:cursor-not-allowed ${
                isActive
                  ? "bg-accent text-accent-contrast shadow-xs font-bold"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={`px-1.5 py-0.2 rounded text-[10px] font-mono ${
                    isActive ? "bg-accent-contrast/20" : "bg-elevated"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  if (variant === "pills") {
    return (
      <div
        ref={listRef}
        role="tablist"
        aria-label={ariaLabel}
        className={`flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-1 ${className}`.trim()}
      >
        {tabs.map((tab, idx) => {
          const isActive = tab.id === activeId;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              aria-selected={isActive}
              aria-controls={`tabpanel-${tab.id}`}
              tabIndex={isActive ? 0 : -1}
              disabled={tab.disabled}
              onClick={() => onChange(tab.id)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={`shrink-0 rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors press-scale flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed ${
                isActive
                  ? "bg-accent text-accent-contrast font-semibold shadow-xs"
                  : "bg-surface border border-border/70 text-text-secondary hover:text-text-primary hover:bg-elevated"
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={`px-1.5 py-0.2 rounded text-[10px] font-mono ${
                    isActive
                      ? "bg-accent-contrast/20"
                      : "bg-elevated text-text-secondary"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  // Default: underline
  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={ariaLabel}
      className={`flex items-center gap-4 sm:gap-6 border-b border-border overflow-x-auto no-scrollbar ${className}`.trim()}
    >
      {tabs.map((tab, idx) => {
        const isActive = tab.id === activeId;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={isActive}
            aria-controls={`tabpanel-${tab.id}`}
            tabIndex={isActive ? 0 : -1}
            disabled={tab.disabled}
            onClick={() => onChange(tab.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`flex items-center gap-2 pb-2.5 -mb-px text-sm font-semibold transition-colors border-b-2 press-scale disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap ${
              isActive
                ? "border-accent text-text-primary"
                : "border-transparent text-text-secondary hover:text-text-primary hover:border-border"
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={`px-1.5 py-0.2 rounded text-[10px] font-mono ${
                  isActive
                    ? "bg-accent/15 text-accent"
                    : "bg-elevated text-text-secondary"
                }`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function TabPanel({
  id,
  activeId,
  className = "",
  children,
}: {
  id: string;
  activeId: string;
  className?: string;
  children: React.ReactNode;
}) {
  if (id !== activeId) return null;

  return (
    <div
      role="tabpanel"
      id={`tabpanel-${id}`}
      aria-labelledby={`tab-${id}`}
      tabIndex={0}
      className={`outline-none ${className}`.trim()}
    >
      {children}
    </div>
  );
}
