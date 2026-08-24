import React from "react";

export type BadgeVariant =
  | "neutral"
  | "positive"
  | "negative"
  | "accent"
  | "info"
  | "large-cap"
  | "mid-cap"
  | "small-cap"
  | "nse"
  | "bse";

export type BadgeSize = "sm" | "md";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
  dot?: boolean;
}

const variantMap: Record<BadgeVariant, string> = {
  neutral: "bg-elevated text-text-secondary border-border/80",
  positive: "bg-gain/10 text-gain border-gain/20",
  negative: "bg-loss/10 text-loss border-loss/20",
  accent: "bg-accent/10 text-accent border-accent/20",
  info: "bg-info/10 text-info border-info/20",
  "large-cap": "bg-badge-large/10 text-badge-large border-badge-large/20",
  "mid-cap": "bg-badge-mid/10 text-badge-mid border-badge-mid/20",
  "small-cap": "bg-badge-small/10 text-badge-small border-badge-small/20",
  nse: "bg-elevated text-text-primary border-border font-mono",
  bse: "bg-elevated text-text-secondary border-border font-mono",
};

const sizeMap: Record<BadgeSize, string> = {
  sm: "px-1.5 py-0.5 text-[10px] font-semibold",
  md: "px-2.5 py-0.5 text-xs font-semibold",
};

export function Badge({
  variant = "neutral",
  size = "md",
  dot = false,
  className = "",
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border ${variantMap[variant]} ${sizeMap[size]} ${className}`.trim()}
      {...props}
    >
      {dot && (
        <span
          className="w-1.5 h-1.5 rounded-full bg-current shrink-0"
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}
