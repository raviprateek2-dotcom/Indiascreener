import React from "react";

export interface SectionHeaderProps {
  title: string;
  subtitle?: string | React.ReactNode;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  divider?: boolean;
  className?: string;
}

export function SectionHeader({
  title,
  subtitle,
  badge,
  actions,
  divider = false,
  className = "",
}: SectionHeaderProps) {
  return (
    <div
      className={`flex flex-col gap-1 ${
        divider ? "border-b border-border/50 pb-3" : ""
      } ${className}`.trim()}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="font-display text-lg font-bold text-text-primary">
            {title}
          </h2>
          {badge}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      {subtitle && (
        <div className="text-xs text-text-secondary">{subtitle}</div>
      )}
    </div>
  );
}
