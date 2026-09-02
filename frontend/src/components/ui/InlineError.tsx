"use client";

import React from "react";
import { Button } from "@/components/Button";
import { COPY } from "@/lib/copy";

export interface InlineErrorProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  className?: string;
}

export function InlineError({
  title = "Unable to load data",
  message = COPY.errors.generic,
  onRetry,
  className = "",
}: InlineErrorProps) {
  return (
    <div
      role="alert"
      className={`flex flex-col items-center justify-center p-6 sm:p-8 rounded-lg border border-loss/30 bg-loss/5 text-center max-w-lg mx-auto my-4 ${className}`.trim()}
    >
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-loss/15 text-loss mb-3">
        <svg
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      </div>

      <h3 className="font-display text-base font-bold text-text-primary mb-1">
        {title}
      </h3>
      <p className="text-xs sm:text-sm text-text-secondary leading-relaxed mb-4 max-w-sm">
        {message}
      </p>

      {onRetry && (
        <Button
          variant="secondary"
          size="sm"
          onClick={onRetry}
          icon={
            <svg
              className="h-3.5 w-3.5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
              <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
              <path d="M16 21h5v-5" />
            </svg>
          }
        >
          {COPY.actions.retry}
        </Button>
      )}
    </div>
  );
}
