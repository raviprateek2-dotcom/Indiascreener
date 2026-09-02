"use client";

/**
 * Shared Button Component — V2 Platform Upgrade.
 *
 * Provides a standardized, accessible interactive button across the application.
 * Adheres strictly to the token system (no raw hex), respects prefers-reduced-motion,
 * and includes built-in loading spinner states and micro-interactions.
 */

import React, { forwardRef } from "react";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
export type ButtonSize = "xs" | "sm" | "md" | "lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
  iconRight?: React.ReactNode;
}

export const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-accent text-[color:theme(colors.base)] font-medium hover:opacity-90 active:scale-[0.98] shadow-sm",
  secondary:
    "bg-elevated border border-border text-text-primary hover:bg-border/60 hover:border-text-secondary active:scale-[0.98]",
  outline:
    "bg-transparent border border-border text-text-primary hover:bg-elevated hover:border-text-secondary active:scale-[0.98]",
  ghost:
    "bg-transparent text-text-secondary hover:text-text-primary hover:bg-elevated active:scale-[0.98]",
  danger:
    "bg-transparent border border-loss/60 text-loss hover:bg-loss/10 active:scale-[0.98]",
};

export const SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: "px-2 py-0.5 text-label rounded-sm",
  sm: "px-2.5 py-1 text-label rounded",
  md: "px-4 py-2 text-body rounded-md",
  lg: "px-5 py-2.5 text-body rounded-md font-medium",
};

export function getButtonClassNames(variant: ButtonVariant = "secondary", size: ButtonSize = "md", className = ""): string {
  return [
    "inline-flex items-center justify-center gap-2 font-sans transition-all select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50 disabled:pointer-events-none disabled:active:scale-100",
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    className,
  ]
    .filter(Boolean)
    .join(" ");
}

function Spinner({ size }: { size: ButtonSize }) {
  const dim = size === "xs" ? 12 : size === "sm" ? 14 : 16;
  return (
    <svg
      className="animate-spin text-current shrink-0"
      width={dim}
      height={dim}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="3"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = "secondary",
    size = "md",
    loading = false,
    disabled = false,
    icon,
    iconRight,
    children,
    className = "",
    type = "button",
    ...rest
  },
  ref,
) {
  const isActuallyDisabled = disabled || loading;

  return (
    <button
      ref={ref}
      type={type}
      disabled={isActuallyDisabled}
      aria-busy={loading ? "true" : undefined}
      className={[
        "inline-flex items-center justify-center gap-2 font-sans transition-all select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50 disabled:pointer-events-none disabled:active:scale-100",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      {loading ? <Spinner size={size} /> : icon ? <span className="shrink-0">{icon}</span> : null}
      {children ? <span>{children}</span> : null}
      {!loading && iconRight ? <span className="shrink-0">{iconRight}</span> : null}
    </button>
  );
});
