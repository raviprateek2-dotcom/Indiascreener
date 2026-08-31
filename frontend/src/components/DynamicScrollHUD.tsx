"use client";

import { useEffect, useState, ComponentType } from "react";
import {
  TrendingUp,
  Calculator,
  Target,
  ShieldCheck,
  FileText,
  Users,
  Landmark,
  GitCompare,
  Newspaper,
  ChevronUp,
  ChevronDown,
  ArrowUp,
} from "lucide-react";

interface SectionItem {
  id: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
}

const SECTIONS: SectionItem[] = [
  { id: "overview", label: "Overview & Chart", icon: TrendingUp },
  { id: "valuation", label: "Valuation & DCF", icon: Calculator },
  { id: "analyst", label: "Analyst Targets", icon: Target },
  { id: "forensics", label: "Forensic Health", icon: ShieldCheck },
  { id: "financials", label: "Financials & DuPont", icon: FileText },
  { id: "shareholding", label: "Shareholding (FII/DII)", icon: Users },
  { id: "corporate", label: "Corporate Actions", icon: Landmark },
  { id: "peers", label: "Sector Peers", icon: GitCompare },
  { id: "news", label: "Filings & News", icon: Newspaper },
];

export function DynamicScrollHUD() {
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeSection, setActiveSection] = useState<string>("overview");
  const [isOpen, setIsOpen] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let ticking = false;

    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const scrollTop = window.scrollY || document.documentElement.scrollTop;
          const scrollHeight = document.documentElement.scrollHeight - document.documentElement.clientHeight;
          const progress = scrollHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / scrollHeight) * 100)) : 0;
          setScrollProgress(Math.round(progress));
          setVisible(scrollTop > 200);

          // Find current active section based on scroll offset
          const sectionElements = SECTIONS.map((s) => ({
            id: s.id,
            el: document.getElementById(s.id),
          })).filter((s) => s.el !== null);

          for (let i = sectionElements.length - 1; i >= 0; i--) {
            const { id, el } = sectionElements[i];
            if (el) {
              const rect = el.getBoundingClientRect();
              if (rect.top <= 160) {
                setActiveSection(id);
                break;
              }
            }
          }

          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
      setIsOpen(false);
    }
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (!visible) return null;

  const currentSectionItem = SECTIONS.find((s) => s.id === activeSection) || SECTIONS[0];

  return (
    <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-2 select-none animate-fade-in">
      {/* Expanded Quick Section Navigator Popup */}
      {isOpen && (
        <div className="mb-2 w-64 rounded-2xl border border-border bg-surface/95 p-3 shadow-2xl backdrop-blur-md animate-scale-in flex flex-col gap-1">
          <div className="flex items-center justify-between px-2 py-1 border-b border-border/60 pb-2">
            <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider">
              Dossier Jump Deck
            </span>
            <span className="text-[11px] font-mono font-bold text-accent">
              {scrollProgress}%
            </span>
          </div>

          <div className="flex flex-col gap-0.5 max-h-60 overflow-y-auto pt-1 no-scrollbar">
            {SECTIONS.map((s) => {
              const isActive = s.id === activeSection;
              const Icon = s.icon;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => scrollToSection(s.id)}
                  className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all text-left ${
                    isActive
                      ? "bg-accent/15 text-accent font-bold border border-accent/30"
                      : "text-text-secondary hover:text-text-primary hover:bg-elevated"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate flex-1">{s.label}</span>
                  {isActive && <span className="text-[10px] text-accent">●</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Floating Dynamic HUD Pill */}
      <div className="flex items-center gap-1.5 p-1 rounded-full border border-border/80 bg-surface/90 shadow-xl backdrop-blur-md">
        {/* Section Jump Toggle Button */}
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center gap-2 pl-3 pr-2.5 py-1 rounded-full hover:bg-elevated transition-colors text-xs font-semibold text-text-primary press-scale"
          title="Open Quick Jump Section Menu"
        >
          {(() => {
            const CurrentIcon = currentSectionItem.icon;
            return <CurrentIcon className="w-3.5 h-3.5 text-accent shrink-0" />;
          })()}
          <span className="hidden sm:inline font-display text-xs truncate max-w-[120px]">
            {currentSectionItem.label}
          </span>
          {isOpen ? (
            <ChevronUp className="w-3 h-3 text-text-secondary" />
          ) : (
            <ChevronDown className="w-3 h-3 text-text-secondary" />
          )}
        </button>

        {/* Circular Progress Gauge */}
        <div className="relative flex items-center justify-center w-7 h-7">
          <svg className="w-7 h-7 -rotate-90" viewBox="0 0 36 36">
            <path
              className="text-border"
              strokeWidth="3.5"
              stroke="currentColor"
              fill="none"
              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
            />
            <path
              className="text-accent transition-all duration-150"
              strokeDasharray={`${scrollProgress}, 100`}
              strokeWidth="3.5"
              strokeLinecap="round"
              stroke="currentColor"
              fill="none"
              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
            />
          </svg>
          <span className="absolute text-[9px] font-mono font-bold text-text-primary">
            {scrollProgress}
          </span>
        </div>

        {/* 1-Click Back to Top */}
        <button
          type="button"
          onClick={scrollToTop}
          className="flex items-center justify-center w-7 h-7 rounded-full bg-elevated hover:bg-accent hover:text-accent-contrast text-text-secondary transition-all press-scale"
          title="Scroll Back to Top"
        >
          <ArrowUp className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
