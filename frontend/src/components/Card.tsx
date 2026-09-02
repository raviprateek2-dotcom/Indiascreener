import React, { forwardRef } from "react";

export type CardVariant = "default" | "elevated" | "interactive" | "metric" | "flush";
export type CardPadding = "none" | "sm" | "md" | "lg";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  padding?: CardPadding;
  as?: React.ElementType;
}

const paddingMap: Record<CardPadding, string> = {
  none: "p-0",
  sm: "p-3 sm:p-4",
  md: "p-4 sm:p-5",
  lg: "p-6 sm:p-8",
};

const variantMap: Record<CardVariant, string> = {
  default: "bg-surface border border-border rounded-lg shadow-xs",
  elevated: "bg-elevated border border-border/80 rounded-lg shadow-sm",
  interactive:
    "bg-surface border border-border rounded-lg shadow-xs transition-all duration-200 hover:border-accent hover:shadow-md hover:-translate-y-0.5 cursor-pointer",
  metric:
    "bg-surface border border-border/80 rounded-lg shadow-xs transition-colors hover:border-text-secondary/50",
  flush: "bg-transparent border-0 rounded-none shadow-none",
};

export const Card = forwardRef<HTMLDivElement, CardProps>(function Card(
  {
    variant = "default",
    padding = "md",
    as: Component = "div",
    className = "",
    children,
    ...props
  },
  ref,
) {
  return (
    <Component
      ref={ref}
      className={`${variantMap[variant]} ${paddingMap[padding]} ${className}`.trim()}
      {...props}
    >
      {children}
    </Component>
  );
});
