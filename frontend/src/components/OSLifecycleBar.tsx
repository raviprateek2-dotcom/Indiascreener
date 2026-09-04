"use client";

import React, { memo } from "react";
import Link from "next/link";
import {
  Compass,
  Filter,
  BarChart3,
  Search,
  ShieldCheck,
  Calculator,
  Bell,
  BookOpen,
  ChevronRight,
} from "lucide-react";

export interface OSLifecycleBarProps {
  activeStage?: string;
  onSelectStage?: (stageId: string) => void;
  className?: string;
}

interface StageItem {
  id: string;
  number: number;
  label: string;
  shortLabel: string;
  icon: React.ElementType;
  targetId?: string;
  href?: string;
}

const OS_STAGES: StageItem[] = [
  { id: "discover", number: 1, label: "Discover", shortLabel: "Disc", icon: Compass, href: "/global" },
  { id: "screen", number: 2, label: "Screen", shortLabel: "Screen", icon: Filter, href: "/screener" },
  { id: "analyse", number: 3, label: "Analyse", shortLabel: "Analyse", icon: BarChart3, targetId: "overview" },
  { id: "investigate", number: 4, label: "Investigate", shortLabel: "Invest", icon: Search, targetId: "forensics" },
  { id: "verify", number: 5, label: "Verify", shortLabel: "Verify", icon: ShieldCheck, targetId: "corporate" },
  { id: "value", number: 6, label: "Value", shortLabel: "Value", icon: Calculator, targetId: "valuation" },
  { id: "monitor", number: 7, label: "Monitor", shortLabel: "Monitor", icon: Bell, targetId: "what-changed" },
  { id: "thesis", number: 8, label: "Thesis", shortLabel: "Thesis", icon: BookOpen, targetId: "thesis-journal" },
];

export const OSLifecycleBar = memo(function OSLifecycleBar({
  activeStage = "analyse",
  onSelectStage,
  className = "",
}: OSLifecycleBarProps) {
  const handleStageClick = (stage: StageItem) => {
    if (stage.targetId) {
      const el = document.getElementById(stage.targetId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth" });
      }
      if (onSelectStage) {
        onSelectStage(stage.id);
      }
    }
  };

  return (
    <div
      data-testid="os-lifecycle-bar"
      aria-label="Investment Intelligence Decision Lifecycle"
      className={`rounded-2xl border border-border bg-surface/95 backdrop-blur-md p-2 sm:p-2.5 shadow-sm overflow-x-auto no-scrollbar ${className}`}
    >
      <div className="flex items-center min-w-max gap-1 sm:gap-1.5">
        {OS_STAGES.map((stage, idx) => {
          const Icon = stage.icon;
          const isActive = activeStage === stage.id;
          const isDossierAnchor = Boolean(stage.targetId);

          const content = (
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-mono font-medium transition-all select-none cursor-pointer ${
                isActive
                  ? "bg-accent text-white shadow-sm font-semibold"
                  : "bg-elevated/40 hover:bg-elevated text-text-secondary hover:text-text-primary"
              }`}
            >
              <span className={`text-[10px] font-bold ${isActive ? "text-white/80" : "text-text-secondary/70"}`}>
                {stage.number}.
              </span>
              <Icon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline font-sans">{stage.label}</span>
              <span className="sm:hidden font-sans">{stage.shortLabel}</span>
            </div>
          );

          return (
            <React.Fragment key={stage.id}>
              {isDossierAnchor ? (
                <button
                  type="button"
                  onClick={() => handleStageClick(stage)}
                  className="focus:outline-none"
                >
                  {content}
                </button>
              ) : (
                <Link href={stage.href || "#"} className="focus:outline-none">
                  {content}
                </Link>
              )}
              {idx < OS_STAGES.length - 1 && (
                <ChevronRight className="w-3 h-3 text-text-secondary/40 shrink-0" />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
});
