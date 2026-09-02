"use client";

import React, { useRef } from "react";
import {
  TrendingUp,
  Coins,
  SlidersHorizontal,
  BarChart3,
  Landmark,
  Globe,
  Plus,
  X,
  Layers,
} from "lucide-react";
import { CompanyLogo } from "../CompanyLogo";
import { useWorkspaceTabs, WorkspaceTab } from "./WorkspaceTabsContext";

function renderTabIcon(tab: WorkspaceTab) {
  const cls = "w-3 h-3 shrink-0";
  if (tab.iconType === "stock" && (tab.symbol || tab.title)) {
    return <CompanyLogo symbol={tab.symbol || tab.title} name={tab.subtitle || tab.title} size={16} />;
  }
  if (tab.iconType === "stock") return <TrendingUp className={cls} />;
  if (tab.iconType === "commodity") return <Coins className={cls} />;
  if (tab.iconType === "screen") return <SlidersHorizontal className={cls} />;
  if (tab.iconType === "compare") return <BarChart3 className={cls} />;
  if (tab.iconType === "fund") return <Landmark className={cls} />;
  return <Globe className={cls} />;
}

export function WorkspaceTabBar() {
  const {
    tabs,
    activeTabId,
    isTabModeEnabled,
    selectTab,
    closeTab,
    closeOtherTabs,
    closeAllTabs,
    toggleTabMode,
  } = useWorkspaceTabs();

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  if (!isTabModeEnabled || tabs.length <= 1) {
    return null;
  }

  const handleWheel = (e: React.WheelEvent) => {
    if (scrollContainerRef.current && e.deltaY !== 0) {
      scrollContainerRef.current.scrollLeft += e.deltaY;
    }
  };

  const handleOpenSearch = () => {
    document.dispatchEvent(new CustomEvent("open-command-palette"));
  };

  return (
    <div
      role="region"
      aria-label="Workspace Tabs"
      className="sticky top-14 z-30 w-full bg-base/95 border-b border-border/70 backdrop-blur-md transition-all select-none"
    >
      <div className="mx-auto max-w-6xl px-2 sm:px-4 flex items-center justify-between gap-2 h-10">
        {/* Left: Tab Strip with Horizontal Scroll */}
        <div
          ref={scrollContainerRef}
          onWheel={handleWheel}
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1 flex-1 mask-gradient-x"
        >
          {tabs.map((tab) => {
            const isActive = tab.id === activeTabId;
            return (
              <div
                key={tab.id}
                role="tab"
                aria-selected={isActive}
                onClick={() => selectTab(tab.id)}
                onAuxClick={(e) => {
                  // Middle-click closes tab
                  if (e.button === 1 && tab.closable) {
                    e.preventDefault();
                    closeTab(tab.id);
                  }
                }}
                className={`group relative flex items-center gap-1.5 px-3 py-1 rounded-t-lg text-xs font-semibold cursor-pointer transition-all duration-150 shrink-0 border-t border-x ${
                  isActive
                    ? "bg-surface text-text-primary border-border shadow-xs"
                    : "bg-surface/40 text-text-secondary border-transparent hover:bg-surface/80 hover:text-text-primary"
                }`}
              >
                {/* 5D Active Top Highlight Bar */}
                {isActive && (
                  <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-accent via-series-2 to-series-4 rounded-t-sm" />
                )}

                <span className="shrink-0 flex items-center">{renderTabIcon(tab)}</span>

                <span className="truncate max-w-[120px] font-mono">
                  {tab.title}
                </span>

                {/* Live Price Chip if available */}
                {tab.price && (
                  <span className="text-[10px] font-mono text-text-secondary pl-0.5 tabular-nums">
                    {tab.price}
                  </span>
                )}

                {/* Close Button */}
                {tab.closable && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      closeTab(tab.id);
                    }}
                    className={`ml-1 flex items-center justify-center h-4 w-4 rounded-full transition-colors ${
                      isActive
                        ? "text-text-secondary hover:bg-elevated hover:text-text-primary"
                        : "opacity-0 group-hover:opacity-100 text-text-secondary hover:bg-surface hover:text-text-primary"
                    }`}
                    title="Close Tab (Middle-click)"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
            );
          })}

          {/* New Tab (+) Trigger */}
          <button
            type="button"
            onClick={handleOpenSearch}
            className="flex items-center justify-center h-6 w-6 rounded-md border border-border/60 bg-surface/60 hover:bg-elevated text-text-secondary hover:text-text-primary transition-colors shrink-0"
            title="Open Stock or Page in New Tab (⌘K)"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>

        {/* Right: Quick Tab Actions */}
        <div className="flex items-center gap-1.5 shrink-0 pl-2">
          {tabs.length > 2 && (
            <button
              type="button"
              onClick={() => closeOtherTabs(activeTabId)}
              className="text-[10px] px-2 py-0.5 rounded bg-surface border border-border/60 text-text-secondary hover:text-text-primary hover:bg-elevated transition-colors hidden sm:inline"
              title="Close All Other Tabs"
            >
              Close Others
            </button>
          )}

          <button
            type="button"
            onClick={closeAllTabs}
            className="text-[10px] px-2 py-0.5 rounded bg-surface border border-border/60 text-text-secondary hover:text-text-primary hover:bg-elevated transition-colors hidden md:inline"
            title="Close All Tabs"
          >
            Reset
          </button>

          <button
            type="button"
            onClick={toggleTabMode}
            className="text-[10px] p-1 rounded text-text-secondary hover:text-text-primary hover:bg-surface transition-colors"
            title="Toggle Tab Bar"
          >
            <Layers className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
