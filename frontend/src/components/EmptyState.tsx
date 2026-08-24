import React from "react";
import Link from "next/link";

export interface EmptyStateAction {
  label: string;
  href?: string;
  onClick?: () => void;
}

export interface EmptyStateProps {
  icon?: React.ReactNode;
  heading: string;
  body: string | React.ReactNode;
  action?: EmptyStateAction | React.ReactNode;
  secondaryAction?: EmptyStateAction;
  children?: React.ReactNode;
  className?: string;
}

function isActionObject(action: unknown): action is EmptyStateAction {
  return typeof action === "object" && action !== null && "label" in action;
}

export function EmptyState({
  icon,
  heading,
  body,
  action,
  secondaryAction,
  children,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center p-8 sm:p-12 rounded-lg border border-dashed border-border bg-surface/50 max-w-lg mx-auto gap-4 ${className}`.trim()}
    >
      {icon ? (
        <div className="flex items-center justify-center w-12 h-12 rounded-full bg-elevated text-text-secondary">
          {icon}
        </div>
      ) : (
        <div className="flex items-center justify-center w-12 h-12 rounded-full bg-elevated text-text-secondary">
          <svg
            className="w-6 h-6"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="10" />
            <path d="m15 9-6 6" />
            <path d="m9 9 6 6" />
          </svg>
        </div>
      )}

      <div className="flex flex-col gap-1.5 max-w-sm">
        <h3 className="font-display text-lg font-bold text-text-primary">
          {heading}
        </h3>
        <div className="text-sm text-text-secondary leading-relaxed">
          {body}
        </div>
      </div>

      {(action || secondaryAction) && (
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {action &&
            (isActionObject(action) ? (
              action.href ? (
                <Link
                  href={action.href}
                  className="inline-flex items-center justify-center px-4 py-2 rounded-md bg-accent text-accent-contrast text-sm font-semibold shadow-xs hover:opacity-90 transition-opacity press-scale"
                >
                  {action.label}
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={action.onClick}
                  className="inline-flex items-center justify-center px-4 py-2 rounded-md bg-accent text-accent-contrast text-sm font-semibold shadow-xs hover:opacity-90 transition-opacity press-scale"
                >
                  {action.label}
                </button>
              )
            ) : (
              action
            ))}

          {secondaryAction &&
            (secondaryAction.href ? (
              <Link
                href={secondaryAction.href}
                className="inline-flex items-center justify-center px-4 py-2 rounded-md border border-border bg-surface text-text-primary text-sm font-medium hover:bg-elevated transition-colors press-scale"
              >
                {secondaryAction.label}
              </Link>
            ) : (
              <button
                type="button"
                onClick={secondaryAction.onClick}
                className="inline-flex items-center justify-center px-4 py-2 rounded-md border border-border bg-surface text-text-primary text-sm font-medium hover:bg-elevated transition-colors press-scale"
              >
                {secondaryAction.label}
              </button>
            ))}
        </div>
      )}

      {children}
    </div>
  );
}
