import React from "react";

export interface SectionHeaderProps {
  title: string;
  subtitle?: string | React.ReactNode;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  freshness?: React.ReactNode;
  divider?: boolean;
  className?: string;
}

export function SectionHeader({
  title,
  subtitle,
  badge,
  actions,
  freshness,
  divider = false,
  className = "",
}: SectionHeaderProps) {
  return (
    <div
      className={`flex flex-col gap-1.5 ${
        divider ? "border-b border-border/50 pb-3" : ""
      } ${className}`.trim()}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-lg sm:text-xl font-bold text-text-primary tracking-tight">
            {title}
          </h2>
          {badge}
          {freshness}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      {subtitle && (
        <div className="text-xs text-text-secondary leading-normal">{subtitle}</div>
      )}
    </div>
  );
}
