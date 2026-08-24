import React, { forwardRef } from "react";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  helperText?: string;
  error?: string;
  options?: SelectOption[];
  wrapperClassName?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  function Select(
    {
      id,
      label,
      helperText,
      error,
      options,
      disabled,
      className = "",
      wrapperClassName = "",
      children,
      ...props
    },
    ref,
  ) {
    const selectId =
      id || (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);

    return (
      <div
        className={`flex flex-col gap-1.5 w-full ${wrapperClassName}`.trim()}
      >
        {label && (
          <label
            htmlFor={selectId}
            className="text-xs font-semibold text-text-primary uppercase tracking-wider"
          >
            {label}
          </label>
        )}

        <div className="relative flex items-center w-full">
          <select
            ref={ref}
            id={selectId}
            disabled={disabled}
            aria-invalid={Boolean(error)}
            aria-describedby={
              error
                ? `${selectId}-error`
                : helperText
                  ? `${selectId}-helper`
                  : undefined
            }
            className={`w-full appearance-none rounded-md border bg-base px-3.5 py-2 pr-9 text-sm text-text-primary transition-all outline-none disabled:opacity-50 disabled:cursor-not-allowed ${
              error
                ? "border-loss focus:ring-2 focus:ring-loss/30"
                : "border-border focus:border-accent focus:ring-2 focus:ring-accent/20"
            } ${className}`.trim()}
            {...props}
          >
            {options
              ? options.map((opt) => (
                  <option
                    key={opt.value}
                    value={opt.value}
                    disabled={opt.disabled}
                  >
                    {opt.label}
                  </option>
                ))
              : children}
          </select>

          <div className="absolute right-3 pointer-events-none text-text-secondary">
            <svg
              className="w-4 h-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </div>
        </div>

        {error ? (
          <p id={`${selectId}-error`} role="alert" className="text-xs text-loss">
            {error}
          </p>
        ) : helperText ? (
          <p id={`${selectId}-helper`} className="text-xs text-text-secondary">
            {helperText}
          </p>
        ) : null}
      </div>
    );
  },
);
